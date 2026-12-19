import { defaultVolume, evening, nextRound } from './timeline';
import type { Soundtrack } from './score';
import { columns, createSpectrum, rows } from './spectrum';

const unlit = new Float32Array(columns * rows);
// 音量以线性增益计，默认位置为 1，满档为 3。
const gainFor = (percent: number) => percent / defaultVolume;

// 乐器和列车共用时钟，但只有经过渐入和混响的乐器进入频谱分析。
export function cueRound(context: BaseAudioContext, { music, train }: Soundtrack, t: number, first: boolean, percent = defaultVolume) {
	const now = context.currentTime;
	const { analyser, sample } = createSpectrum(context);
	const sources: AudioBufferSourceNode[] = [];
	function cue(buffer: AudioBuffer, at: number, offset: number, output: AudioNode) {
		const source = context.createBufferSource();
		source.buffer = buffer;
		const fade = context.createGain();
		fade.gain.setValueAtTime(0, now);
		fade.gain.linearRampToValueAtTime(1, now + .12);
		source.connect(fade).connect(output);
		source.start(now + Math.max(0, at - t), offset);
		sources.push(source);
	}

	const offset = Math.max(t, evening.piano);
	const volume = context.createGain();
	if (first && offset < evening.reply) {
		const when = now + offset - t;
		const span = evening.reply - evening.piano;
		volume.gain.setValueAtTime(.18 + .82 * (offset - evening.piano) / span, when);
		volume.gain.linearRampToValueAtTime(1, when + evening.reply - offset);
	}
	// 旋钮与入场渐强分开控制，调音量不会改写已排好的起音和渐强。
	const knob = context.createGain();
	knob.gain.value = gainFor(percent);
	volume.connect(knob).connect(analyser).connect(context.destination);
	cue(music, evening.piano, offset, volume);
	if (t < evening.depart) {
		cue(train, evening.trainStart, Math.max(0, t - evening.trainStart), context.destination);
	}
	return {
		sample,
		setVolume(value: number) {
			const now = context.currentTime;
			knob.gain.cancelScheduledValues(now);
			knob.gain.setTargetAtTime(gainFor(value), now, .018);
		},
		stop() {
			for (const source of sources) {
				source.stop();
				source.disconnect();
			}
			analyser.disconnect();
		},
	};
}

export function createPlayback(
	context: AudioContext,
	soundtrack: Soundtrack,
	draw: (elapsed: number, storyTime: number, dots?: Float32Array, volume?: number) => void,
	onBlocked: () => void,
) {
	let frame = 0;
	let running = false;
	let elapsed = 0;
	let start = 0;
	let pending: number | undefined;
	let attempt = 0;
	const { air } = soundtrack;
	let round: ReturnType<typeof cueRound> | undefined;
	let roundStart = 0;
	let volume = defaultVolume;
	function setVolume(value: number) {
		volume = Math.max(0, Math.min(100, value));
		round?.setVolume(volume);
	}
	let ambience: ReturnType<typeof startAmbience> | undefined;

	function time() {
		return (ambience ? context.currentTime : performance.now() / 1000) - start;
	}

	function startAmbience(now: number) {
		const bed = context.createBufferSource();
		bed.buffer = air;
		bed.loop = true;
		const wind = context.createBiquadFilter();
		const city = context.createBiquadFilter();
		city.frequency.value = 160;
		const breeze = context.createGain();
		const streets = context.createGain();
		const level = context.createGain();
		level.gain.setValueAtTime(0, now);
		level.gain.linearRampToValueAtTime(1, now + .15);
		level.connect(context.destination);
		bed.connect(wind).connect(breeze).connect(level);
		bed.connect(city).connect(streets).connect(level);
		bed.start(now, elapsed % air.duration);
		return {
			update(seconds: number, t: number) {
				const distance = Math.max(0, Math.min(1, (t - 15) / 22, (75 - t) / 10));
				const gust = Math.sin(seconds * .69) + .42 * Math.sin(seconds * 1.9);
				const gain = 1 - .78 * distance;
				wind.frequency.value = 820 + gust * 150 - distance * 325;
				breeze.gain.value = (.03 + .007 * gust) * gain;
				streets.gain.value = .072 * gain;
			},
			stop() {
				bed.stop();
				bed.disconnect();
				level.disconnect();
			},
		};
	}

	function startPlayback(withSound: boolean) {
		running = true;
		if (withSound) {
			const now = context.currentTime;
			start = now - elapsed;
			ambience = startAmbience(now);
		} else {
			start = performance.now() / 1000 - elapsed;
		}
		tick();
	}

	let last = -1;
	function tick() {
		const seconds = time();
		// 在曲间提前排好下一次起音，暂停后按剩余时间继续等待。
		while (seconds >= roundStart + evening.duration) {
			roundStart = nextRound(roundStart);
			round?.stop();
			round = undefined;
		}
		if (ambience && !round) round = cueRound(context, soundtrack, seconds - roundStart, roundStart === 0, volume);
		if (seconds - last >= 1 / 32) {
			const storyTime = Math.max(0, seconds - roundStart);
			ambience?.update(seconds, storyTime);
			draw(seconds, storyTime, storyTime >= evening.piano ? round?.sample() : undefined, ambience ? volume : 0);
			last = seconds;
		}
		frame = requestAnimationFrame(tick);
	}

	function cancelAttempt() {
		attempt++;
		window.clearTimeout(pending);
		pending = undefined;
	}

	function play(withSound: boolean) {
		if (running || pending !== undefined) return;
		if (!withSound || context.state === 'running') {
			startPlayback(withSound);
			return;
		}

		// 自动播放受限时，部分浏览器会让 resume() 一直等待用户交互。
		// 一旦显示询问框，旧请求即使迟到也不能再启动声音。
		const id = ++attempt;
		const finish = () => {
			if (id !== attempt) return;
			cancelAttempt();
			if (context.state === 'running') startPlayback(true);
			else onBlocked();
		};
		pending = window.setTimeout(finish, 600);
		void context.resume().then(finish, finish);
	}

	function pause(redraw = true) {
		cancelAttempt();
		if (!running) return;
		elapsed = time();
		const withMusic = !!round;
		running = false;
		cancelAnimationFrame(frame);
		round?.stop();
		round = undefined;
		ambience?.stop();
		ambience = undefined;
		// 暂停时灯珠熄灭，指针停在原位。静音观看时始终不显示指针。
		if (redraw) draw(elapsed, Math.max(0, elapsed - roundStart), withMusic ? unlit : undefined, withMusic ? volume : 0);
		if (context.state === 'running') void context.suspend();
	}

	return { play, pause, setVolume, destroy: () => pause(false) };
}

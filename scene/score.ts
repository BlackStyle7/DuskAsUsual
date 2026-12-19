import { loadInstruments } from './instruments';
import { evening } from './timeline';

// 列车只合成实际经过的八秒，沿用原来的声像、滤波与音量曲线。
function renderTrain(air: AudioBuffer) {
	const { trainStart } = evening;
	const length = evening.depart - trainStart;
	const pass = evening.pass - trainStart;
	const ctx = new OfflineAudioContext(2, length * air.sampleRate, air.sampleRate);
	const rail = ctx.createBufferSource();
	rail.buffer = air;
	const filter = ctx.createBiquadFilter();
	const level = ctx.createGain();
	curve(level.gain, [0,0], [pass-1,.069], [pass,.18], [pass+2,.14], [length,0]);
	const passing = ctx.createStereoPanner();
	curve(passing.pan, [0,.61], [pass-2,.61], [pass,0], [pass+3,-.65]);
	rail.connect(filter).connect(level).connect(passing).connect(ctx.destination);
	rail.start();
	curve(filter.frequency, [0,480], [pass-2,480], [pass,1750], [pass+1,1170], [length,180]);
	const motor = ctx.createOscillator();
	motor.type = 'triangle';
	curve(motor.frequency, [0,95], [pass-2,95], [pass,81], [length,52]);
	const rumble = ctx.createGain();
	rumble.gain.value = .53;
	motor.connect(rumble).connect(level);
	motor.start();
	return ctx.startRendering();
}

function curve(param: AudioParam, ...points: [number, number][]) {
	for (const [time, value] of points) param.linearRampToValueAtTime(value, time);
}

export type Soundtrack = Awaited<ReturnType<typeof renderScore>>;

// 只把钢琴、弦乐及它们的混响送进乐器轨。
export async function renderScore(onProgress: (fraction: number) => void, signal: AbortSignal) {
	const { duration, reprise, pass, depart } = evening;
	const rate = 24000;
	const ctx = new OfflineAudioContext(2, duration * rate, rate);
	const master = ctx.createGain();
	master.connect(ctx.destination);
	master.gain.setValueAtTime(0, 0);
	master.gain.linearRampToValueAtTime(1, .06);
	master.gain.setValueAtTime(1, duration - .06);
	master.gain.linearRampToValueAtTime(0, duration);

	function noise(seconds: number) {
		const buffer = ctx.createBuffer(2, seconds * rate, rate);
		for (let i = 0; i < 2; i++) {
			const samples = buffer.getChannelData(i);
			for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1;
		}
		return buffer;
	}

	// 播放器逐渐退出听觉中心，列车经过后声音回到左下角。
	const room = ctx.createConvolver();
	const impulse = noise(2);
	for (let c = 0; c < 2; c++) {
		const samples = impulse.getChannelData(c);
		for (let i = 0; i < samples.length; i++) samples[i] *= Math.exp(-i / (rate * .29));
	}
	room.buffer = impulse;
	const wet = ctx.createGain();
	curve(wet.gain, [0,.24], [16,.24], [51,.69], [68,.69], [pass,.18], [depart,.24]);
	room.connect(wet).connect(master);
	const keys = ctx.createGain();
	const speaker = ctx.createBiquadFilter();
	speaker.type = 'lowpass';
	curve(speaker.frequency, [0,2650], [15,2650], [45,7800], [66,7800], [pass,2650]);
	const pan = ctx.createStereoPanner();
	curve(pan.pan, [0,-.42], [16,-.42], [44,-.05], [68,-.05], [pass,-.42]);
	// 车声掩住琴声。车尾离开前就能听清正在弹的半句。
	curve(keys.gain, [0,1], [reprise,1], [pass,.24], [pass+2,.16], [depart-1,.74], [depart,1]);
	keys.connect(speaker).connect(pan).connect(master);
	speaker.connect(room);
	const strings = ctx.createStereoPanner();
	strings.pan.value = .26;
	strings.connect(master);
	strings.connect(room);


	const play = await loadInstruments(ctx, signal, fraction => onProgress(fraction * .32));
	signal.throwIfAborted();

	// 第一声回应移至第 22 秒，合奏略微收紧，保留钢琴迟疑与列车经过的相对时机。
	function duetTime(time: number) {
		if (time < 16.42 || time >= 64) return time;
		return evening.reply + (time - 19.18) * (64 - evening.reply) / (64 - 19.18);
	}

	// 钢琴的低声部和右手各有自己的呼吸。音符依次写入起音秒数、音高、留音长度、力度。
	type Note = [number, number, number, number];
	function pianoAt(start: number, notes: Note[]) {
		for (const [offset, pitch, length, touch] of notes) {
			play('piano', keys, start + offset, pitch, length, touch * .36);
		}
	}
	function piano(start: number, notes: Note[]) {
		pianoAt(duetTime(start), notes);
	}
	function bass(start: number, root: number, fifth: number, third: number) {
		piano(start, [[0,root,3.45,.41],[.62,fifth,2.65,.30],[1.18,third,1.96,.32]]);
	}

	// 开头的右手从 B 落回 A。后来学会等候，停在 B 上，留住余音。
	const rising: Note[] = [[.16,62,2.18,.51],[.81,67,1.4,.71],[1.29,69,1.16,.58]];
	function waitForCello(at: number) {
		piano(at, [...rising,[1.71,71,1.88,.68]]);
	}
	function question(at: number) {
		bass(at,43,50,59);
		piano(at, [...rising,[1.71,71,1.44,.93],[2.39,69,1.23,.63]]);
	}
	function answer(at: number) {
		bass(at,42,50,57);
		piano(at, [[.05,66,2.3,.66],[1.46,62,2,.49],[2.57,69,1.41,.55],[3.17,71,1.18,.59]]);
	}
	question(evening.piano);
	answer(9.12);
	bass(13.04,40,47,55);
	piano(13.04, [[.08,74,1.85,.82],[.95,71,1.57,.61],[1.65,67,2.14,.67],[2.9,66,1.3,.48]]);
	piano(16.18, [[0,48,2.48,.39],[.54,55,2.1,.32],[.62,64,1.7,.57],[1.37,67,1.62,.54]]);
	question(16.42);
	answer(20.54);

	// 前两次大提琴接在钢琴之后。第三次起，钢琴自己省去句尾的 A。
	bass(24.43,40,47,55);
	waitForCello(24.43);
	bass(28.62,48,55,64);
	waitForCello(28.62);

	// 大提琴唱出 G–A–G，隔 1.68 秒钢琴在高八度学它。这里用实际播放秒数。
	function dialogue(at: number, hesitant = false) {
		play('cello', strings, at, 55, .87, .124);
		play('cello', strings, at + .64, 57, .76, .137);
		play('cello', strings, at + 1.16, 55, 1.34, .118);
		pianoAt(at + 1.68, hesitant
			? [[0,67,1.22,.59],[.64,69,.91,.42]]
			: [[0,67,1.32,.63],[.64,69,1.03,.74],[1.16,67,1.8,.64]]);
	}
	dialogue(duetTime(31.14));
	bass(32.39,45,52,60);
	piano(32.39, [[2.77,72,1.46,.51]]);
	bass(36.33,38,45,54);
	piano(36.33, [[.12,69,2.65,.61],[.81,66,1.76,.51],[2.63,62,1.86,.44],[3.18,67,1.33,.56]]);
	bass(40.21,47,55,62);
	piano(40.21, [[.08,71,1.82,.7],[.82,74,2.26,.78],[2.4,79,1.96,.73],[3.1,78,1.5,.47]]);
	bass(44.26,48,55,64);
	piano(44.26, [[.09,76,2,.74],[1.27,74,1.67,.55],[1.95,71,2.5,.68],[3.55,67,1.13,.42]]);
	bass(48.22,40,47,55);
	piano(48.22, [[.09,66,1.54,.6],[.87,67,2.2,.75],[1.78,71,1.43,.59],[2.41,74,2.1,.82]]);
	bass(52.12,42,50,57);
	piano(52.12, [[.11,76,1.78,.79],[.91,74,2.37,.77],[2.04,69,1.21,.54],[2.8,66,1.68,.47]]);
	bass(56.14,48,55,64);
	piano(56.14, [[.21,67,2.5,.63],[.92,71,2.01,.7],[1.73,74,2,.79],[2.48,76,1.9,.77]]);
	bass(60.06,45,52,60);
	piano(60.06, [[.1,72,1.96,.64],[1.32,71,1.6,.57],[1.97,69,2.2,.66]]);

	// 同一句邀请。这次钢琴只跟了两个音，弦声还在时就自己弹回开头。
	dialogue(63.54, true);
	piano(64, [[0,38,2.85,.36]]);
	question(reprise);
	answer(reprise + 4.12);

	// 接着开头的低音走向继续弹。列车远去时，右手正从 D 经过 B 落回 G。
	const solo = reprise + 8.04;
	bass(solo,40,47,55);
	piano(solo, [[.08,74,1.85,.64],[1.06,71,1.57,.56],[1.96,67,2.14,.69],[3.1,66,1.32,.42]]);
	bass(solo + 4.18,48,55,64);
	piano(solo + 4.18, [[.12,64,1.82,.56],[.86,62,1.94,.45],[1.97,67,2.3,.62],[2.03,59,1.9,.35],[3.23,69,1.41,.42]]);

	// 独奏渐渐舒展，保留对话中钢琴自己的旋律。
	bass(84.36,47,55,62);
	piano(84.36, [[.12,71,1.94,.61],[.92,74,2.18,.66],[2.26,71,1.64,.54],[3.19,67,1.47,.43]]);
	piano(88.44, [[0,48,2.74,.38],[.22,69,1.76,.59],[.62,55,2.07,.3],
		[1.18,64,1.54,.32],[1.43,67,1.62,.55]]);

	// 回到开头的和声，却还保留着等大提琴的停顿。
	bass(evening.lastPhrase,43,50,59);
	waitForCello(evening.lastPhrase);

	const replies: Note[] = [
		[19.18,55,1.65,.093],[22.95,54,1.93,.094],[27.24,52,1.92,.104],
		[34,59,1.19,.12],[34.96,60,1.61,.113],
		[36.3,57,2.21,.11],[38.29,54,2,.102],[39.96,55,2.19,.126],[41.83,59,2.61,.14],
		[44,60,2.47,.133],[46.13,59,1.37,.126],[47.23,55,1.55,.13],[48.45,52,2.11,.125],
		[50.19,55,2.3,.15],[52.06,57,2.14,.134],[53.95,62,2.36,.15],[56,60,2.6,.154],
		[58.32,59,1.42,.135],[59.45,55,1.31,.123],[60.47,57,2.31,.143],[62.47,60,1.25,.136],
		[65.68,59,1.47,.125],[66.57,57,2.14,.123],[68.51,55,2.16,.127],[70.35,50,2.72,.092],
	];
	for (const [time, pitch, length, level] of replies) play('cello', strings, duetTime(time), pitch, length, level);

	// 弦乐只在想象展开时靠近，给最后一声回应留下独奏的空间。
	const ensemble = ctx.createStereoPanner();
	ensemble.pan.value = -.24;
	ensemble.connect(master);
	ensemble.connect(room);
	for (const [i, [low, high]] of [[55,62],[55,64],[59,67],[57,66],[55,64],[60,64]].entries()) {
		const at = duetTime(39.83 + 4 * i);
		play('violin', ensemble, at, low, 4.82, .052);
		play('violin', strings, at + .26, high, 4.35, .039);
	}

	const air = noise(12);
	// 离线音频时间反映已合成的长度，不依赖设备的渲染速度。
	let frame = 0;
	function report() {
		onProgress(.32 + .68 * ctx.currentTime / duration);
		frame = requestAnimationFrame(report);
	}
	// 离开场景时立即停止进度采样。浏览器没有取消离线渲染的接口。
	const stop = () => cancelAnimationFrame(frame);
	signal.addEventListener('abort', stop, { once: true });
	try {
		frame = requestAnimationFrame(report);
		const [music, train] = await Promise.all([ctx.startRendering(), renderTrain(air)]);
		return { music, train, air };
	} finally {
		signal.removeEventListener('abort', stop);
		stop();
	}
}

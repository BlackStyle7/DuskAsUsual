const files = import.meta.glob<string>('./samples/*.mp3', { eager: true, query: '?url', import: 'default' });

type Instrument = 'piano' | 'cello' | 'violin';
type Recording = { pitch: number; buffer: AudioBuffer; level: number };

export async function loadInstruments(
	ctx: OfflineAudioContext, signal: AbortSignal, progress: (fraction: number) => void,
) {
	const bank: Record<Instrument, Recording[]> = { piano: [], cello: [], violin: [] };
	const entries = Object.entries(files);
	let loaded = 0;
	await Promise.all(entries.map(async ([path, url]) => {
		const [, instrument, name, octave] = path.match(/(piano|cello|violin)-([A-G])(\d)\.mp3$/)!;
		const pitch = (Number(octave) + 1) * 12 + [9,11,0,2,4,5,7][name.charCodeAt(0) - 65];
		const response = await fetch(url, { signal });
		if (!response.ok) throw new Error(`采样加载失败 ${path} (${response.status})`);
		const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
		signal.throwIfAborted();

		// 各音的起弓强度不同，用前半秒的能量平衡相邻音之间的响度。
		const samples = buffer.getChannelData(0);
		const count = Math.floor(buffer.sampleRate / 2);
		let energy = 0;
		for (let i = 0; i < count; i++) energy += samples[i] ** 2;
		const level = Math.min(1.65, .18 / Math.max(.01, Math.sqrt(energy / count)));
		bank[instrument as Instrument].push({ pitch, buffer, level });
		progress(++loaded / entries.length);
	}));

	for (const group of Object.values(bank)) group.sort((a,b) => a.pitch - b.pitch);

	return (instrument: Instrument, output: AudioNode, start: number, pitch: number, length: number, volume: number) => {
		const sample = bank[instrument].reduce((best, next) =>
			Math.abs(next.pitch - pitch) < Math.abs(best.pitch - pitch) ? next : best);
		const source = ctx.createBufferSource();
		source.buffer = sample.buffer;
		source.playbackRate.value = 2 ** ((pitch - sample.pitch) / 12);
		const duration = Math.min(length, (sample.buffer.duration - .03) / source.playbackRate.value);
		const amp = ctx.createGain();
		const peak = volume * sample.level;
		amp.gain.setValueAtTime(0, start);
		if (instrument === 'piano') {
			amp.gain.linearRampToValueAtTime(peak, start + .008);
			amp.gain.setValueAtTime(peak, start + duration * .68);
			amp.gain.exponentialRampToValueAtTime(.0001, start + duration);
		} else {
			const attack = instrument === 'cello' ? .23 : 1.2;
			amp.gain.linearRampToValueAtTime(peak, start + Math.min(attack, duration * .4));
			amp.gain.linearRampToValueAtTime(peak * .88, start + duration * .68);
			amp.gain.linearRampToValueAtTime(0, start + duration);
		}
		source.connect(amp).connect(output);
		source.start(start, .02);
		source.stop(start + duration);
	};
}

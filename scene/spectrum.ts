export const columns = 16;
export const rows = 8;

// 固定 60–6000 Hz。每列在对数频率轴上向左右各展开一列，邻列交叠。
// 用播放设备的实际采样率换算频点，不依赖离线配乐的采样率。
export function createSpectrum(context: BaseAudioContext) {
	const analyser = context.createAnalyser();
	analyser.fftSize = 2 ** Math.round(Math.log2(context.sampleRate * .09));
	analyser.smoothingTimeConstant = 0;
	const binHz = context.sampleRate / analyser.fftSize;
	const spectrum = new Float32Array(analyser.frequencyBinCount);
	const step = (Math.min(6000, context.sampleRate / 2) / 60) ** (1 / columns);
	const bands = Array.from({ length: columns }, (_, i) => {
		const center = 60 * step ** (i + .5);
		const start = Math.ceil(center / step / binHz);
		const end = Math.min(spectrum.length, Math.ceil(center * step / binHz));
		const weights = new Float32Array(end - start);
		let sum = 0;
		for (let k = start; k < end; k++) {
			const weight = 1 - Math.abs(Math.log(k * binHz / center) / Math.log(step));
			weights[k - start] = weight;
			sum += weight;
		}
		// 高频段更宽，平均功率会稀释钢琴泛音。只给 600 Hz 以上的列做固定补偿。
		const boost = 3 * Math.max(0, Math.log2(center / 600));
		return { start, weights, sum, boost };
	});

	const heights = new Float32Array(columns);
	const hold = new Float32Array(columns);
	const dots = new Float32Array(columns * rows);
	let last = context.currentTime;

	function sample() {
		const now = context.currentTime;
		const dt = Math.min(.1, now - last);
		last = now;
		analyser.getFloatFrequencyData(spectrum);
		const attack = 1 - Math.exp(-dt / .045);
		const release = 1 - Math.exp(-dt / .26);
		const afterglow = Math.exp(-dt / .105);
		for (let i = 0; i < columns; i++) {
			const { start, weights, sum, boost } = bands[i];
			// 分贝先还原为功率。固定量程保留入场渐强、列车掩蔽和曲尾的强弱差。
			let energy = 0;
			for (let j = 0; j < weights.length; j++) {
				energy += weights[j] * 10 ** (spectrum[start + j] / 10);
			}
			const db = 10 * Math.log10(energy / sum) + boost;
			const level = Math.min(1, Math.max(0, (db + 76) / 36));
			const target = rows * level ** 1.35;
			const delta = target - heights[i];
			if (delta > 0) {
				heights[i] += delta * attack;
				hold[i] = now + .065;
			} else if (now >= hold[i]) {
				heights[i] += delta * release;
			}
			// 每颗灯的余辉独立衰减。顶端一行按小数部分渐亮，避免在临界值闪烁。
			for (let row = 0; row < rows; row++) {
				const index = row * columns + i;
				const intensity = Math.min(1, Math.max(0, heights[i] - row));
				dots[index] = Math.max(intensity, dots[index] * afterglow);
				if (dots[index] < .015) dots[index] = 0;
			}
		}
		return dots;
	}
	return { analyser, sample };
}

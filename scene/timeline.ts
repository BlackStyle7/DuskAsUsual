import { garden, kitchen, rooms, type Layer } from './layers';
import { fronts, onWall } from './perspective';

// 旋钮每三分之一圈有八档，默认档保留封稿时的配乐增益。
export const volumeSteps = 24;
export const defaultVolume = 100 / 3;

// 时间以秒计。钢琴已经重奏开头，列车的机械声才进入近景。
export const evening = {
	duration: 95,
	gap: 15,
	piano: 5,
	reply: 22,
	approach: 62,
	reprise: 68,
	trainStart: 70,
	pass: 73,
	depart: 78,
	lastPhrase: 91.2,
} as const;

// 曲间留白结束就响起钢琴，扣除仅在首次入场播放的前奏时间。
export function nextRound(start: number) {
	return start + evening.duration + evening.gap - evening.piano;
}

function fade(t: number, from: number, to: number) {
	const u = Math.max(0, Math.min(1, (t - from) / (to - from)));
	return u * u * (3 - 2 * u);
}

function gust(time: number) {
	return .5 + .35 * Math.sin(time * .69) + .15 * Math.sin(time * 1.9);
}

function roomPeriod(on: number) {
	return 102 + (on * 13) % 49;
}

// 住户的作息随街区时间推进，曲间和下一轮起音都不会重置。
function roomLight(elapsed: number, on: number) {
	const period = roomPeriod(on);
	const local = elapsed % period;
	// 错开各户的熄灯时间，晚归的住户也至少留灯半分钟。
	const off = Math.max(on + 30, period - 12 - (on * 7) % 46);
	return fade(local, on, on + .75) * (1 - fade(local, off, off + 1.5));
}

export interface Painter {
	begin: (seconds: number, light: number) => void;
	paint: (layer: Layer, alpha?: number, transform?: DOMMatrixReadOnly) => void;
	radio: (volume: number, progress?: number, dots?: Float32Array) => void;
}

const flights = [
	[33, 630, 590, 146, 1],
	[49, 775, 405, 113, .52],
	[42, 1660, -775, 196, -.65],
] as const;
const rail = new DOMMatrix().translate(0, 492).skewYSelf(1.7);
const plants = {
	shadow: new DOMMatrix([-1.06, 0, -.16, -.42, 1537, 805]),
	right: new DOMMatrix().translate(1491, 627).scale(-.89, .9),
	left: new DOMMatrix().translate(341, 680).scale(.79, .82),
};
const windows = rooms.map(([on, a, b, c, d, x, y, lamp]) => ({
	on, lamp, lower: y > 450, transform: onWall(x, y).multiply(new DOMMatrix([a, b, c, d, 0, 0])),
}));
const steamY = fronts.east(1407, 242).y;
const laundry = ([
	['hanger', 1367, 264.5, .75],
	['shirt', 1384, 264.5, 1],
	['linen', 1399, 262.1, .86],
	['hanger', 1410, 261, .59],
] as const).map(([item, x, y, size]) => ({ item, x, y: fronts.east(x, y).y, size }));

export function createFrame({ begin, paint, radio }: Painter) {
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');

	function plant(side: keyof typeof plants, windTime: number) {
		const shadow = side === 'shadow';
		// 只有右侧花箱向左探出的三枝能投进光里。枝叶与影子共用同一个摆角。
		for (let index = shadow ? 4 : 0; index < 7; index++) {
			const time = windTime - (side === 'left' ? 0 : .65) - index * .08;
			const angle = gust(time) * (2.8 + 1.3 * Math.sin(time * 2.8 + index)) + .4 * Math.sin(time * 4);
			const root = plants[side].translate(-107 + index * 36, 0);
			paint((shadow ? 'shade' : 'stem') + index as Layer, shadow ? .35 : 1, root.rotate(side === 'left' ? angle : -angle));
		}
	}

	function lightRooms(elapsed: number, lower: boolean) {
		for (const room of windows) {
			if (room.lower !== lower) continue;
			const alpha = roomLight(elapsed, room.on);
			if (alpha > 0) paint(room.lamp, alpha, room.transform);
		}
	}

	function balconies(elapsed: number, windTime: number) {
		paint('westBalconies');
		paint('eastBalconies');
		paint('curtainGlow', roomLight(elapsed, kitchen[0]));
		paint('gardenGlow', roomLight(elapsed, garden[0]));
		// 风先经过对面的晾衣绳。衣架以挂钩为轴，织物下摆稍微滞后。
		for (const { item, x, y, size } of laundry) {
			const time = windTime + .8 - (x - 1367) * .006;
			const breeze = gust(time);
			const angle = breeze * (7 + 3 * Math.sin(time * 2.8 + x));
			const cloth = new DOMMatrix().translate(x, y).rotate(angle).scale(size);
			if (item !== 'hanger') cloth.skewXSelf(-6 * gust(time - .24));
			paint(item, 1, cloth);
		}

		if (reduced.matches) return;
		const [on] = kitchen;
		const age = elapsed % roomPeriod(on) - on;
		const heat = fade(age, 5, 10) * (1 - fade(age, 31, 38));
		if (!heat) return;
		for (let i = 0; i < 3; i++) {
			const u = (age / 4.8 + i / 3) % 1;
			const x = 1407 - u * (9 + gust(windTime - u) * 13);
			const y = steamY - 26 * u;
			const alpha = heat * .43 * fade(u, 0, .23) * (1 - fade(u, .38, 1));
			paint('steam', alpha, new DOMMatrix().translate(x, y).scale(.42 + .96 * u));
		}
	}

	return (elapsed: number, t: number, dots?: Float32Array, volume = defaultVolume) => {
		const windTime = reduced.matches ? 0 : elapsed;
		const glow = fade(t, 23, 53) * (1 - fade(t, 63, 80));
		const light = .16 + .16 * Math.cos(windTime * .097) + .68 * glow;
		const reflection = .24 + .76 * light;

		begin(windTime, light);
		paint('towers');
		paint('crowns', reflection);
		for (const layer of [5, 6]) {
			const dx = (10 + 4 * layer) * Math.sin(windTime * .025 + layer * .19);
			paint(layer === 5 ? 'mistWest' : 'mistEast', .8, new DOMMatrix().translate(dx, 0));
		}
		paint('horizon');
		paint('sunlight', .69 + .31 * light);
		paint('sun');
		flights.forEach(([period, x, distance, y, size], i) => {
			const phase = (windTime / period + .42 + i * .12) % 1;
			const scale = size * (1 - .72 * phase);
			const transform = new DOMMatrix().translate(x + distance * phase, y + phase * 54);
			paint('air', fade(phase, 0, .14) * (1 - fade(phase, .68, 1)), transform.scale(scale, Math.abs(scale)));
		});
		paint('rooftops');
		paint('glints', reflection);
		paint('viaduct');
		paint('eastWing');
		paint('district');
		paint('facets', reflection);
		paint('westLights', .68 + .32 * fade(elapsed, 8, 15));
		paint('bridgeLights', .32 + .68 * fade(elapsed, 17, 23));
		paint('eastLights', .42 + .58 * fade(elapsed, 26, 35));
		lightRooms(elapsed, false);
		balconies(elapsed, windTime);
		paint('bloom');

		const { approach, pass, depart } = evening;
		if (!reduced.matches && t >= approach && t < depart) {
			const u = (t - approach) / (pass - approach);
			const travel = u < 1 ? 500 * u ** 5 : 500 + 2500 * (u - 1) + 11 * (t - pass) ** 2;
			paint('train', 1, rail.translate(1287 - travel, -7).scale(.48 + .52 * fade(t, approach, pass)));
		}
		paint('rail');
		paint('street');
		paint('laneLights');
		lightRooms(elapsed, true);
		paint('floor');
		paint('sunpatch', .60 + .17 * light);

		// 栏杆和花箱的投影盖在叶影上，减弱背光处的明暗变化。
		plant('shadow', windTime);
		paint('railing');
		paint('coat');
		plant('right', windTime);
		plant('left', windTime);
		paint('pots');
		paint('table');
		// 每轮以第一声钢琴为零点，片头和曲间的环境声都不占刻度。
		const progress = dots && t >= evening.piano && t < evening.duration
			? (t - evening.piano) / (evening.duration - evening.piano) : undefined;
		radio(volume, progress, reduced.matches || volume === 0 ? undefined : dots);
	};
}

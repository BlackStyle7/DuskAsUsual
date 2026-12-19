import { fronts, horizon } from './perspective';
import { drawCity, shadeApartments } from './city';
import type { Images, Layer, bounds } from './layers';

type Rect = readonly [number, number, number, number];
type Face = typeof fronts.west;

// 每列取两处控制点，中间为立面投影，上下接回原画中的管道、梁和吊缆。
// 同一张画纸上的反光、阳台物件、局部灯光均沿用这些分界。
function seams(x: number, street: boolean) {
	const points: [number, number][] = [];
	const pin = (y: number) => points.push([y, y]);
	const wall = (face: Face, top: number, bottom: number, weight = 1) => {
		for (const y of [top, bottom]) points.push([y, y + weight * (face(x, y).y - y)]);
	};
	// 转角侧面的楼板在底稿中已有各自的斜率，以其端点为采样边界。
	const turn = (x0: number, x1: number, vp: number, shift: number, edges: number[][]) => {
		const t = (x - x0) / (x1 - x0);
		const scale = 1 - (x - x0) / (vp - x0);
		for (const [y, drop] of edges) {
			points.push([y + t * drop, horizon + (y + shift - horizon) * scale]);
		}
	};
	if (street) {
		if (x >= 330 && x < 602) {
			wall(fronts.workshop, 440, 520, Math.min(1, Math.max(0, (526 - x) / 40)));
		}
		if (x >= 550 && x <= 785) {
			wall(fronts.left, 530, 708);
			pin(802);
		} else if (x >= 1055 && x < 1275) {
			pin(506);
			wall(fronts.right, 548, 720);
			pin(810);
		}
	} else if (x >= 204 && x < 435) {
		pin(153);
		wall(fronts.west, 184, 290, Math.min(1, (x - 204) / 30));
		pin(314);
	} else if (x >= 435 && x < 484) {
		pin(165);
		turn(435, 485, 1050, -5, [[203, 12], [224, 11], [245, 8], [266, 5], [287, -1]]);
		wall(fronts.bridge, 297, 355, Math.min(1, (x - 435) / 39));
		pin(390);
	} else if (x >= 484 && x < 810) {
		pin(228);
		wall(fronts.bridge, 273, 355);
		pin(390);
	} else if (x >= 810 && x < 845) {
		pin(275);
		turn(810, 844, 1040, -2, [[300, 10.6], [319, 3.6], [337, -3.4], [346, -4.4], [356, -6.4]]);
		pin(390);
	} else if (x >= 1260) {
		if (x >= 1405 && x < 1452) {
			turn(1452, 1406, 650, -8, [[82, 19], [115, 12], [138, 11], [162, 8], [185, 7]]);
		} else if (x >= 1452) {
			pin(25);
			wall(fronts.eastTop, 68, 172, Math.min(1, Math.max(0, (1598 - x) / 26)));
		}
		if (x >= 1280) {
			wall(fronts.east, 213, 344, Math.min(1, (x - 1280) / 52, Math.max(0, (1555 - x) / 35)));
		}
		if (x < 1298) {
			turn(1298, 1264, 650, -3, [[380, 11], [389, 12], [399, 12], [456, 7]]);
		} else {
			wall(fronts.eastBase, 377, 448, Math.min(1, Math.max(0, (1540 - x) / 40)));
		}
		pin(490);
	}
	return points;
}

// 只在装载时合成一次。逐列采样保持立柱竖直，原图透明边缘按预乘颜色插值。
function projectPrint(image: Images[Layer], [x, y, w, h]: Rect, street: boolean) {
	const canvas = document.createElement('canvas');
	canvas.width = image.width;
	canvas.height = image.height;
	const ctx = canvas.getContext('2d')!;
	const sx = image.width / w, sy = image.height / h;
	for (let i = 0; i < image.width; i++) {
		const points = seams(x + (i + .5) / sx, street);
		if (!points.length) {
			ctx.drawImage(image, i, 0, 1, image.height, i, 0, 1, image.height);
			continue;
		}
		points.unshift([points[0][0] - 400, points[0][1] - 400]);
		points.push([y + h + 500, y + h + 500]);
		for (let j = 1; j < points.length; j++) {
			const [a, b] = points[j - 1], [c, d] = points[j];
			const top = Math.max(0, Math.round((b - y) * sy));
			const end = Math.min(image.height, Math.round((d - y) * sy));
			if (end <= top) continue;
			const ratio = (c - a) / (d - b);
			const start = (a - y) * sy + (top - (b - y) * sy) * ratio;
			ctx.drawImage(image, i, start, 1, (end - top) * ratio, i, top, 1, end - top);
		}
	}
	ctx.scale(sx, sy);
	ctx.translate(-x, -y);
	return ctx;
}

export function projectCity(images: Images, layout: typeof bounds) {
	const plates: Layer[] = [
		'district', 'facets', 'eastLights', 'westLights', 'bridgeLights',
		'eastBalconies', 'westBalconies', 'curtainGlow', 'gardenGlow', 'street', 'laneLights',
	];
	for (const name of plates) {
		const ctx = projectPrint(images[name], layout[name], name === 'street' || name === 'laneLights');
		if (name === 'district') shadeApartments(ctx);
		images[name] = ctx.canvas;
	}
	drawCity(images, layout);
}

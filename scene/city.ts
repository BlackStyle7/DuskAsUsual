import { block, fronts, leftHome, rightHome, type Point } from './perspective';
import type { Images, bounds } from './layers';

type Box = ReturnType<typeof block>;
type Plane = (u: number, v: number) => Point;
type Ink = string | CanvasGradient;

// 分别在远轨两侧合成，保留天空、后画的窗灯和前景。
function air(ctx: CanvasRenderingContext2D, distance: 'far' | 'middle') {
	const far = distance === 'far';
	ctx.save();
	ctx.globalCompositeOperation = 'source-atop';
	const veil = ctx.createLinearGradient(0, 295, 0, 530);
	veil.addColorStop(0, far ? '#efaa9900' : '#ab839700');
	veil.addColorStop(.42, far ? '#ec9c9232' : '#b784930b');
	veil.addColorStop(.74, far ? '#a281a238' : '#997baa22');
	veil.addColorStop(1, '#665d9000');
	ctx.fillStyle = veil;
	ctx.fillRect(0, 295, 1600, 235);
	// 日轮下方的街谷透进金色，向两侧逐渐回到低云的灰紫色。
	ctx.translate(1035, 344);
	ctx.scale(1, .44);
	const glow = ctx.createRadialGradient(0, 0, 15, 0, 0, 390);
	glow.addColorStop(0, far ? '#ffdc8e70' : '#ffca8754');
	glow.addColorStop(.52, far ? '#ffb48134' : '#ffac7c1f');
	glow.addColorStop(1, '#fc987500');
	ctx.fillStyle = glow;
	ctx.fillRect(-390, -390, 780, 780);
	ctx.restore();
}

// 用同一组空间坐标画建筑的面、檐口和窗格。u、v 沿楼面取 0 到 1，层高沿竖向给出。
function brush(ctx: CanvasRenderingContext2D) {
	function fill(color: Ink, ...points: Point[]) {
		ctx.fillStyle = color;
		ctx.beginPath();
		for (const point of points) ctx.lineTo(...point);
		ctx.closePath();
		ctx.fill();
	}

	function rect(p: Plane, ink: Ink, l: number, t: number, r: number, b: number) {
		fill(ink, p(l, t), p(r, t), p(r, b), p(l, b));
	}

	function windows(p: Plane, floors: number, pitch: number, bays: number, seed: number) {
		for (let i = 0; i < floors; i++) {
			const y = i * pitch;
			rect(p, '#292544', .015, y + 1, .985, y + .81 * pitch);
			for (let j = 0; j < bays; j++) {
				const l = (j + .16) / bays, r = (j + .94) / bays;
				const value = (seed + 13 * i + 17 * j + i * j * 3) % 37;
				const glass = value < 4 ? '#f7b77e' : value < 9 ? '#987584' : value < 25 ? '#514b70' : '#393652';
				rect(p, glass, l, y + .24 * pitch, r, y + .68 * pitch);
				if (j % 3 === 1) rect(p, '#241f3e', r, y + 2, r + .05 / bays, y + pitch);
			}
			rect(p, '#211d41a8', 0, y + .59 * pitch, 1, y + .66 * pitch);
			rect(p, '#9d7080', 0, y + .78 * pitch, 1, y + .83 * pitch);
			rect(p, '#332741', 0, y + .88 * pitch, 1, y + pitch);
			rect(p, '#e69873', .05, y + .78 * pitch, i % 2 ? .34 : .62, y + .82 * pitch);
		}
	}

	function roof(p: Box, ink: Ink, edge: Ink) {
		rect(p, ink, 0, 0, 1, 1);
		rect(p, '#36254466', .06, .18, .91, .83);
		rect(p, '#3c2a4666', .32, .2, .34, .83);
		rect(p, edge, 0, 0, 1, .07);
		rect(p, edge, 0, 0, .025, 1);
	}

	function vent(p: Box, u: number, w: number, h: number) {
		// 框在屋面内的机箱和百叶。背阳面多留一截投影。
		rect(p, '#34233f88', u, .18, Math.min(1, u + w + .24), .65);
		const top: Plane = (a, b) => p(a, b, -h);
		const grill: Plane = (a, dy) => p(a, .23, dy);
		fill('#965c69', top(u, .23), top(u, .67), p(u, .67), p(u, .23));
		rect(top, '#cd8272', u, .23, u + w, .67);
		rect(grill, '#443550', u, -h, u + w, 0);
		rect(grill, '#f6b177', u, -h, u + w, 1 - h);
		for (let i = 1; i < 6; i++) {
			const x = u + w * i / 6;
			rect(grill, '#755777', x, 2 - h, x + w / 18, -1);
		}
	}

	function house(p: Box, color: string, bays: number, seed: number, pitch = 19) {
		const front: Plane = (u, y) => p(u, 0, y);
		const side: Plane = (v, y) => p(0, v, y);
		const y = p(0, 0)[1];
		const shade = ctx.createLinearGradient(0, y, 0, 521);
		shade.addColorStop(0, '#714e6b');
		shade.addColorStop(.4, '#504365');
		shade.addColorStop(1, '#373353');
		rect(side, shade, 0, 0, 1, 160);
		rect(front, '#524365', 0, 0, 1, 160);
		windows(front, 7, pitch, bays, seed);
		if (seed % 2) {
			for (let j = 1; j < 6; j++) rect(side, '#352c4b9c', j / 7, 7, j / 7 + .075, 69);
		}
		for (let i = 0; i < 4; i++) {
			const a = i * pitch;
			rect(side, '#3a2c4d', 0, a, 1, a + 3);
			rect(side, '#b17577', 0, a, 1, a + 1);
			rect(side, '#2f1e3d55', .18, a + 3, .23, a + 9);
		}
		roof(p, color, '#e59676');
		rect(front, '#ffbd82', 0, 0, 1, 1.6);
		rect(front, '#231c3866', .65, 2, .71, 64);
		if (seed % 3) vent(p, .14 + .08 * (seed % 5), .38, 6 + seed % 5);
		if (seed === 16 || seed === 12) {
			rect(front, '#372a47', .1, -12, .58, -10.4);
			for (const u of [.1, .22, .45, .56]) rect(front, '#372a47', u, -11, u + .024, 0);
			rect(front, '#433351', .45, -26, .47, 0);
			rect(front, '#4d394d', .37, -21, .54, -19.5);
		}
		// 檐下积灰、板缝和接缝下的水痕。
		for (let i = 0; i < 24; i++) {
			const u = ((i * 31 + seed * 7) % 97) / 100;
			rect(front, '#2c203a66', u, 1, u + .012, 2 + (i * seed) % 5);
			rect(side, '#ffcc9059', u, 1, u + .017, 2);
		}
		if (seed === 12 || seed === 13) {
			rect(front, '#282644', .02, 4, .08, 36);
			rect(front, '#73c7c5', .04, 6, .06, 29);
			rect(front, '#ffc88d', .02, 8, .03, 12);
		}
		return { p, front, side, pitch };
	}

	// 被相邻楼体截断的阳光。near、far 是从屋沿向下量到明暗交界线的距离。
	function sunlight({ p, side, pitch }: ReturnType<typeof house>, near: number, far: number) {
		const light = ctx.createLinearGradient(...side(.5, 0), ...side(.5, Math.max(near, far)));
		light.addColorStop(0, '#ffab55cb');
		light.addColorStop(1, '#fb6f3f77');
		ctx.save();
		ctx.beginPath();
		ctx.moveTo(...side(0, 0));
		ctx.lineTo(...side(1, 0));
		ctx.lineTo(...side(1, far));
		ctx.lineTo(...side(0, near));
		ctx.clip();
		ctx.globalCompositeOperation = 'screen';
		rect(side, light, 0, 0, 1, Math.max(near, far));
		for (let y = 0; y < Math.max(near, far); y += pitch) {
			rect(side, '#ffb866af', 0, y, 1, y + 1.3);
		}
		rect(side, '#ffb063ae', .02, 0, .07, near);
		ctx.restore();
		rect(p, '#ffbd715e', 0, 0, .12, 1);
		rect(p, '#ffed94bd', 0, .1, .038, .76);
	}

	function home(p: Box, pitch: number, seed: number) {
		const side: Plane = (v, y) => p(0, v, y);
		rect(side, '#514467', 0, 0, 1, 201);
		windows(side, 9, pitch, 7, seed);
		rect(side, '#271c4480', 0, 0, 1, 200);
		rect(side, '#a5666a', 0, 0, .04, 193);
		roof(p, '#704961', '#b47978');
	}

	return { rect, fill, home, house, sunlight };
}

function middle(ctx: CanvasRenderingContext2D) {
	const { house, fill, sunlight } = brush(ctx);
	const shade = ctx.createLinearGradient(0, 418, 0, 565);
	shade.addColorStop(0, '#705272');
	shade.addColorStop(1, '#272441');
	ctx.fillStyle = shade;
	ctx.fill(new Path2D('M0 750V421H383V451H533V509H623V425H713V447H788V488H870V475H982V449H1118V475H1224V433H1364V403H1600V750Z'));

	house(block(617, 412, 87, -38, 368), '#af6b71', 10, 7, 17);
	const west = house(block(858, 442, -70, 22, 1090), '#965c70', 8, 5, 18);
	sunlight(west, 33, 12);
	const tower = house(block(1059, 416, -78, 12, 1190), '#a46b78', 9, 16, 16);
	fill('#382c516b', tower.front(0, 42), tower.front(.5, 32), tower.front(.76, 32),
		tower.front(1, 25), tower.front(1, 110), tower.front(0, 110));
	house(block(920, 485, -63, 30, 1170), '#654e6d', 7, 14);
	const center = house(block(997, 450, -55, 16, 1190), '#b87577', 7, 13);
	sunlight(center, 8, 23);
	const east = house(block(1235, 418, 90, -36, 900), '#b37376', 10, 6, 17);
	sunlight(east, 18, 37);
	const corner = house(block(1177, 460, 83, -48, 750), '#bc786d', 10, 12, 20);
	sunlight(corner, 31, 14);
	house(block(1088, 478, 72, -36, 656), '#855474', 9, 4, 21);

	ctx.save();
	ctx.globalCompositeOperation = 'source-atop';
	// 架空住宅的梁底和斜撑投在左侧机房上，最右侧仍透进一小条天光。
	const bridge = ctx.createLinearGradient(0, 385, 0, 494);
	bridge.addColorStop(0, '#282044bc');
	bridge.addColorStop(.58, '#2b244e9c');
	bridge.addColorStop(1, '#3c345518');
	fill(bridge, [458, 365], [746, 365], [683, 403], [634, 403], [609, 420],
		[637, 420], [665, 405], [686, 405], [531, 494], [458, 494]);
	// 近轨的阴影逐层沉入楼缝。
	const lower = ctx.createLinearGradient(0, 462, 0, 531);
	lower.addColorStop(0, '#211e4200');
	lower.addColorStop(1, '#211e42c9');
	ctx.fillStyle = lower;
	ctx.fillRect(0, 462, 1600, 130);
	ctx.restore();
	air(ctx, 'middle');
}

// 单独处理架空楼和两侧住宅。遮挡止于立面轮廓，不会盖住梁间露出的远街。
export function shadeApartments(ctx: CanvasRenderingContext2D) {
	ctx.save();
	ctx.globalCompositeOperation = 'source-atop';
	const overhang = ctx.createLinearGradient(0, 343, 0, 464);
	overhang.addColorStop(0, '#19163994');
	overhang.addColorStop(.52, '#31234f58');
	overhang.addColorStop(1, '#38325f00');
	ctx.fillStyle = overhang;
	ctx.fill(new Path2D('M425 343L478 346H811L844 339V354L792 385L719 464H313V397L366 373H384Z'));
	// 金属支架与竖井被斜撑切出的余光。
	ctx.fillStyle = '#ff945265';
	ctx.fill(new Path2D('M783 396L800 381V399L783 416ZM780 420L797 403V408L780 425ZM677 358L688 358L718 386L711 386Z'));
	ctx.fillStyle = '#ffd58eb3';
	ctx.fill(new Path2D('M797 385L800 382V398L797 401ZM784 415L798 401V403L784 418Z'));
	// 右侧圆角悬挑下方只有外侧一根支柱接到夕照。
	ctx.fillStyle = '#201c426e';
	ctx.fill(new Path2D('M1336 335L1519 339V389L1440 388L1406 373L1360 353Z'));
	ctx.fillStyle = '#ff925483';
	ctx.fill(new Path2D('M1353 346L1359 348L1371 371V382L1365 383V370Z'));
	ctx.restore();
}

// 远轨后只保留薄薄的转角和屋沿。越接近视平线，屋顶越窄。
function distant(ctx: CanvasRenderingContext2D) {
	const { rect } = brush(ctx);
	for (const p of [
		block(842, 334, -37, 13, 1090), block(931, 384, -35, 9, 1120),
		block(999, 375, -45, 16, 1180), block(1115, 357, 40, -14, 780),
		block(1212, 347, 45, -12, 780),
	]) {
		const side: Plane = (v, dy) => p(0, v, dy);
		if (p(0, 0)[1] > p(0, 1)[1]) rect(p, '#c6837f', 0, 0, 1, 1);
		rect(side, '#745779a8', 0, 0, 1, 52);
		rect(side, '#ffbe7d', 0, 0, 1, 2);
		for (let i = 1; i <= 4; i++) {
			rect(side, '#735779', 0, i * 10, 1, i * 10 + 1.5);
			rect(side, '#ffc08388', .12, i * 10 + 3, .36, i * 10 + 6);
		}
	}
}

export function drawCity(images: Images, layout: typeof bounds) {
	for (const name of ['towers', 'rooftops', 'district', 'street'] as const) {
		const image = images[name];
		const canvas = document.createElement('canvas');
		canvas.width = image.width;
		canvas.height = image.height;
		const ctx = canvas.getContext('2d')!;
		const [x, y, w, h] = layout[name];
		ctx.scale(canvas.width / w, canvas.height / h);
		ctx.translate(-x, -y);
		if (name === 'towers') {
			ctx.drawImage(image, x, y, w, h);
			// 塔冠在低云之上，雾只吞没底部几层。
			const mist = ctx.createLinearGradient(0, 167, 0, 302);
			mist.addColorStop(0, '#ffba8700');
			mist.addColorStop(.65, '#ffb47d40');
			mist.addColorStop(1, '#f6ad9099');
			ctx.globalCompositeOperation = 'source-atop';
			ctx.fillStyle = mist;
			ctx.fillRect(x, y, w, h);
		} else if (name === 'rooftops') {
			ctx.drawImage(image, x, y, w, h);
			distant(ctx);
			air(ctx, 'far');
		} else if (name === 'district') {
			middle(ctx);
			// 悬索只跟随两端挂点，跨街部分独立于各栋楼的立面。
			ctx.strokeStyle = '#312945';
			ctx.lineWidth = 1.4;
			ctx.beginPath();
			ctx.moveTo(1343, fronts.east(1343, 262).y);
			ctx.quadraticCurveTo(1284, 417, 1157, 391);
			ctx.moveTo(1348, fronts.east(1348, 262).y);
			ctx.quadraticCurveTo(1304, 397, 1163, 387);
			ctx.stroke();
			ctx.drawImage(image, x, y, w, h);
		} else {
			ctx.drawImage(images.underpass, ...layout.underpass);
			const { home } = brush(ctx);
			home(leftHome, 26 * .79, 7);
			home(rightHome, 26 * .95, 11);
			ctx.drawImage(image, x, y, w, h);
		}
		images[name] = canvas;
	}
}

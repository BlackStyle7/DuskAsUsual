// 1600 × 900 的固定移轴相机。保留竖线和原画构图，视平线在太阳下方。
const center = 800;
export const horizon = 346;
const focal = 1500;

function perpendicular(vp: number) {
	return center - focal ** 2 / (vp - center);
}

export type Point = [number, number];

// 每栋楼以朝街的转角为局部原点，单位取该处一像素所对应的长度。
// 用原画给定的正面、侧面宽度反求两条正交边的空间长度。
export function block(x: number, y: number, width: number, side: number, depthVP: number) {
	const frontVP = perpendicular(depthVP);
	const dzFront = width / (frontVP - x - width);
	const dzSide = side / (depthVP - x - side);
	return (u: number, v: number, down = 0): Point => {
		const a = u * dzFront, b = v * dzSide;
		const z = 1 + a + b;
		const horizontal = x - center + a * (frontVP - center) + b * (depthVP - center);
		return [center + horizontal / z, horizon + (y - horizon + down) / z];
	};
}

const leftVP = 1180, rightVP = 560;
export const leftHome = block(782, 557, -229, 42, leftVP);
export const rightHome = block(1057, 567, 275, -46, rightVP);

// 手绘立面保留每根立柱的横坐标。先去掉底稿的斜切，再按立面在该列的逆深度投影。
// 灯、晾衣架和纹理共用这个变换，局部小物件取安装点处的切平面。
function facade(anchor: number, skew: number, depthVP: number, shift: number, intercept?: number) {
	const slope = Math.tan(skew * Math.PI / 180);
	if (intercept !== undefined) shift -= intercept + slope * anchor;
	const span = perpendicular(depthVP) - anchor;
	return (x: number, y: number) => {
		const scale = 1 - (x - anchor) / span;
		const offset = y - horizon + shift - slope * (x - anchor);
		return { y: horizon + offset * scale, scale, tilt: -slope * scale - offset / span };
	};
}

export const fronts = {
	west: facade(435, 2.5, 1050, -5),
	bridge: facade(810, 1, 1040, -2),
	eastTop: facade(1452, -7.5, 650, -8),
	east: facade(1369, -4.3, 650, -5),
	eastBase: facade(1298, -1.8, 650, -3),
	left: facade(782, -2, leftVP, 0, 26),
	right: facade(1057, 3, rightVP, 0, -55.4),
	workshop: facade(346, 3, 1050, 3),
};

export function onWall(x: number, y: number) {
	const face = y > 450 ? (x < 530 ? fronts.workshop : x < 900 ? fronts.left : fronts.right)
		: x < 440 ? fronts.west : x < 900 ? fronts.bridge : y < 190 ? fronts.eastTop : fronts.east;
	const p = face(x, y);
	return new DOMMatrix([1, p.tilt, 0, p.scale, x, p.y]);
}

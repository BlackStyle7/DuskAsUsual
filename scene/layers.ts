import { projectCity } from './projectPrint';

// 原画坐标保持不变，额外画幅只在投影和取景时计入。
export const margin = 100;
export const frameWidth = 1600 + 2 * margin;
export const frameHeight = 900 + 2 * margin;
export const skyHeight = 440 + margin;
export const bounds = {
	towers: [540, 74, 776, 336],
	crowns: [580, 110, 676, 154],
	mistWest: [300, 202, 484, 106],
	mistEast: [1014, 202, 500, 118],
	horizon: [0, 264, 1600, 214],
	sunlight: [702, 56, 666, 526],
	sun: [1010, 294, 50, 50],
	air: [-4, -14, 58, 28],
	rooftops: [0, 148, 1600, 654],
	glints: [800, 320, 480, 80],
	viaduct: [0, 304, 1600, 336],
	district: [0, 0, 1600, 758],
	eastWing: [1440, -100, 260, 824],
	facets: [414, 64, 1088, 276],
	bloom: [580, 162, 880, 394],
	lamp: [-16, -14, 62, 48],
	livingRoom: [-16, -14, 62, 48],
	blueRoom: [-16, -14, 62, 48],
	curtainGlow: [1424, 224, 42, 32],
	gardenGlow: [1416, 269, 68, 48],
	westLights: [264, 276, 260, 182],
	eastLights: [1350, 94, 250, 312],
	bridgeLights: [466, 329, 350, 140],
	laneLights: [526, 513, 724, 207],
	westBalconies: [230, 180, 210, 112],
	eastBalconies: [1350, 80, 222, 268],
	shirt: [-10, -2, 20, 20],
	linen: [-6, -1, 12, 16],
	hanger: [-7, -2, 14, 10],
	steam: [-12, -14, 24, 26],
	train: [-4, -54, 976, 60],
	rail: [0, 410, 1600, 390],
	street: [0, 416, 1600, 416],
	underpass: [0, 520, 1600, 312],
	floor: [-100, 720, 1800, 280],
	sunpatch: [464, 720, 1236, 280],
	railing: [-100, 576, 1800, 424],
	coat: [-100, -100, 1610, 928],
	pots: [0, 590, 1700, 310],
	table: [-100, 620, 892, 380],
	stem0: [-251, -210, 307, 293],
	shade0: [-251, -210, 307, 293],
	stem1: [-176, -197, 237, 248],
	shade1: [-176, -197, 237, 248],
	stem2: [-117, -183, 183, 211],
	shade2: [-117, -183, 183, 211],
	stem3: [-106, -265, 208, 275],
	shade3: [-106, -265, 208, 275],
	stem4: [-123, -315, 322, 358],
	shade4: [-123, -315, 322, 358],
	stem5: [-83, -311, 348, 375],
	shade5: [-83, -311, 348, 375],
	stem6: [-63, -230, 324, 307],
	shade6: [-63, -230, 324, 307],
	clouds: [-180, -120, 1960, 560],
} as const;

export type Layer = keyof typeof bounds;
export type Images = Record<Layer, HTMLImageElement | HTMLCanvasElement>;

// 亮灯时间、窗格在街区里的仿射变换和灯色。两户带有单独的阳台反光。
export const kitchen = [4, 1, -0.0752, 0, 1, 1427, 229.639, 'lamp'] as const;
export const garden = [16, 1, -0.0752, 0, 1, 1427, 281.639, 'livingRoom'] as const;
export const rooms = [
	[14, 0.48, 0.0084, 0, 0.48, 532.2, 299.2896, 'livingRoom'],
	[35, 0.48, 0.0084, 0, 0.48, 699.24, 302.2053, 'lamp'],
	[7, 0.48, 0.0084, 0, 0.48, 615.72, 313.2274, 'blueRoom'],
	[48, 0.48, 0.0084, 0, 0.48, 587.88, 325.2215, 'livingRoom'],
	[20, 0.82, 0.0358, 0, 0.82, 286.56, 198.0765, 'livingRoom'],
	[52, 0.82, 0.0358, 0, 0.82, 381.68, 223.5495, 'lamp'],
	[11, 0.82, 0.0358, 0, 0.82, 334.12, 242.793, 'blueRoom'],
	[60, 0.82, -0.108, 0, 0.82, 1452, 92, 'livingRoom'],
	[24, 0.82, -0.108, 0, 0.82, 1547.12, 100.7972, 'blueRoom'],
	kitchen,
	[43, 1, -0.0752, 0, 1, 1485, 251.2779, 'blueRoom'],
	garden,
	[32, 1, -0.0752, 0, 1, 1485, 303.2779, 'lamp'],
	[39, 0.79, -0.0276, 0, 0.79, 553, 563.6888, 'livingRoom'],
	[27, 0.95, 0.0498, 0, 0.95, 1222.3, 600.358, 'lamp'],
	[64, 0.76, 0.0398, 0, 0.76, 346, 477.76, 'livingRoom'],
] as const;

export async function loadArt(signal: AbortSignal, progress: (fraction: number) => void) {
	const urls = import.meta.glob<string>('./art/*.png', { eager: true, query: '?url', import: 'default' });
	const layers = Object.keys(bounds) as Layer[];
	const images = {} as Images;
	let loaded = 0;
	await Promise.all(layers.map(async name => {
		const image = new Image();
		image.src = urls[`./art/${name}.png`];
		await image.decode();
		signal.throwIfAborted();
		images[name] = image;
		progress(++loaded / (layers.length + 1));
	}));
	projectCity(images, bounds);
	progress(1);
	return images;
}

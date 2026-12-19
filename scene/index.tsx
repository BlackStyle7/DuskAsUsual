import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPlayback } from './playback';
import { volumeSteps } from './timeline';
import credits from './samples/CREDITS.txt?url&no-inline';
import styles from './index.module.less';

export interface DuskSceneProps {
	paused?: boolean;
	onProgress?: (percent: number, message?: string) => void | Promise<void>;
	onReady?: () => void;
	onError?: (stage: string, reason: unknown) => void;
}

function SoundDialog({ retry, choose }: { retry: boolean; choose: (withSound: boolean) => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	useLayoutEffect(() => {
		const dialog = ref.current!;
		dialog.showModal();
		return () => dialog.close();
	}, []);

	return (
		<dialog ref={ref} className={styles.dialog} aria-labelledby="dusk-sound-title"
			aria-describedby="dusk-sound-info" onCancel={event => {
				event.preventDefault();
				choose(false);
			}}>
			<h2 id="dusk-sound-title">
				<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
					stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
					<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12"/>
				</svg>
				{retry ? '声音未能开启' : '允许播放声音吗？'}
			</h2>
			<p id="dusk-sound-info">
				{retry ? '请检查浏览器的声音设置，点击「确定」重试。' : '浏览器需要你的许可。点击「确定」播放音乐和环境声。'}
				点击「取消」只播放画面。
			</p>
			<div>
				<button type="button" onClick={() => choose(false)}>取消</button>
				<button type="button" onClick={() => choose(true)}>确定</button>
			</div>
		</dialog>
	);
}

export function DuskScene(props: DuskSceneProps) {
	const { paused = false } = props;
	// 宿主可随时换回调或暂停，已准备好的纹理、配乐和播放位置继续复用。
	const callbacks = useRef(props);
	useLayoutEffect(() => { callbacks.current = props; }, [props]);
	const [attempt, setAttempt] = useState(0);
	const [progress, setProgress] = useState(0);
	const picture = useRef<HTMLDivElement>(null);
	const playback = useRef<ReturnType<typeof createPlayback> | null>(null);
	const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
	const [step, setStep] = useState(volumeSteps / 3);
	const volume = step * 100 / volumeSteps;
	const percent = Math.round(volume);
	const [sound, setSound] = useState<'auto' | 'ask' | 'enabled' | 'silent' | 'retry'>('auto');
	const asking = sound === 'ask' || sound === 'retry';

	useEffect(() => {
		const controller = new AbortController();
		const { signal } = controller;
		let frame = 0;
		let audio: AudioContext | undefined;
		const host = picture.current!;
		let percent = -1;
		let stage = '';
		function report(value: number, message?: string) {
			if (signal.aborted || value <= percent) return;
			percent = value;
			if (message) stage = message;
			setProgress(value);
			return callbacks.current.onProgress?.(value, message);
		}

		function release() {
			controller.abort();
			cancelAnimationFrame(frame);
			playback.current?.destroy();
			playback.current = null;
			void audio?.close();
			audio = undefined;
		}

		async function prepare() {
			// 跳过 StrictMode 下已卸载的第一次初始化。
			await Promise.resolve();
			if (signal.aborted) return;
			report(0, '黄昏照旧 · 加载场景资源');
			audio = new AudioContext();
			const [score, { prepareScene }] = await Promise.all([import('./score'), import('./renderer')]);
			if (signal.aborted) return;
			report(5, '载入天空、街区和露台纹理');
			const draw = await prepareScene(host, signal, fraction => {
				report(5 + Math.floor(19 * fraction), fraction === 1 ? '合成场景首帧' : undefined);
			});
			if (signal.aborted) return;
			report(25, '载入钢琴和弦乐采样');
			const soundtrack = await score.renderScore(fraction => {
				if (fraction >= .32 && percent < 47) report(47, '合成配乐和城市环境声');
				report(25 + Math.floor(70 * fraction));
			}, signal);
			if (signal.aborted) return;
			report(97, '同步画面和声音');
			playback.current = createPlayback(audio, soundtrack, draw, () => {
				setSound(previous => previous === 'enabled' ? 'retry' : 'ask');
			});
			await report(100, '黄昏照旧 · 准备完成');
			if (signal.aborted) return;
			// 首帧、声音和最后一次进度更新均就绪后通知宿主。
			frame = requestAnimationFrame(() => {
				setPhase('ready');
				callbacks.current.onReady?.();
			});
		}

		prepare().catch(reason => {
			if (signal.aborted) return;
			release();
			console.error('黄昏照旧加载失败', reason);
			setPhase('failed');
			callbacks.current.onError?.(stage, reason);
		});
		return release;
	}, [attempt]);

	useEffect(() => {
		const scene = playback.current;
		if (phase !== 'ready' || !scene) return;
		const sync = () => {
			if (paused || document.hidden || asking) scene.pause();
			else scene.play(sound !== 'silent');
		};
		document.addEventListener('visibilitychange', sync);
		sync();
		return () => document.removeEventListener('visibilitychange', sync);
	}, [phase, paused, asking, sound]);

	const active = phase === 'ready' && !paused && !asking;
	useEffect(() => {
		if (phase === 'ready') playback.current?.setVolume(volume);
	}, [phase, volume]);

	useEffect(() => {
		if (!active || sound === 'silent') return;
		function adjust(direction: number) {
			setStep(previous => Math.max(0, Math.min(volumeSteps, previous + direction)));
		}
		function ignore(event: KeyboardEvent | WheelEvent) {
			return document.hidden || event.defaultPrevented || event.ctrlKey || event.metaKey ||
				event.altKey || event.shiftKey || (event.target instanceof HTMLElement &&
					(event.target.isContentEditable || event.target.matches('input, textarea, select')));
		}
		function onKey(event: KeyboardEvent) {
			if (ignore(event) || event.isComposing || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
			event.preventDefault();
			adjust(event.key === 'ArrowUp' ? 1 : -1);
		}
		// 起滚和反向时立即响应，随后合并触控板连续发出的小幅滚动。
		let delta = 0;
		let last: WheelEvent | undefined;
		function onWheel(event: WheelEvent) {
			if (ignore(event) || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
			event.preventDefault();
			const start = !last || event.timeStamp - last.timeStamp > 200 || last.deltaY * event.deltaY < 0;
			last = event;
			delta += Math.abs(event.deltaY);
			if (start || event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || delta >= 32) {
				adjust(-Math.sign(event.deltaY));
				delta = 0;
			}
		}
		window.addEventListener('keydown', onKey);
		window.addEventListener('wheel', onWheel, { passive: false });
		return () => {
			window.removeEventListener('keydown', onKey);
			window.removeEventListener('wheel', onWheel);
		};
	}, [active, sound]);

	function chooseSound(withSound: boolean) {
		// 在确定按钮的点击事件内直接调用 resume，保留浏览器的用户激活状态。
		playback.current?.play(withSound);
		setSound(withSound ? 'enabled' : 'silent');
	}

	return (
		<div className={styles.scene}>
			<div className={styles.frame}>
				<div className={styles.art}>
					<div className={styles.picture} ref={picture} role="img" aria-label="黄昏下的露台，窗灯在立体轨道两旁渐次亮起" />
					{active && sound !== 'silent' && (
						<div className={styles.knob} role="slider" tabIndex={0} aria-label="收音机音乐音量"
							aria-orientation="vertical" aria-valuenow={percent} aria-valuetext={percent + '%'}
							title={`音乐音量 ${percent}% · 上下键或滚轮调节`} />
					)}
				</div>
				{active && (
					<a className={styles.credits} href={credits} target="_blank" rel="noreferrer">音源署名</a>
				)}
			</div>
			{!paused && phase !== 'ready' && (
				<div className={styles.status} role="status">
					{phase === 'loading' ? <>
						黄昏照旧 · {progress}%
						<progress value={progress} max={100} aria-label="场景准备进度" />
					</> : <>
						场景加载失败
						<button type="button" onClick={() => {
							setProgress(0);
							setPhase('loading');
							setAttempt(value => value + 1);
						}}>重新加载</button>
					</>}
				</div>
			)}
			{asking && !paused && <SoundDialog retry={sound === 'retry'} choose={chooseSound} />}
		</div>
	);
}

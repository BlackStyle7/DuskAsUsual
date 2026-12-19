import { execFileSync } from 'node:child_process';
import { closeSync, copyFileSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mode = process.argv[2];
if (!['--check', '--publish'].includes(mode)) throw new Error('请选择 --check 或 --publish');
const remote = 'https://github.com/BlackStyle7/DuskAsUsual.git';
const branch = 'refs/heads/gh-pages';
const message = 'Publish Dusk As Usual static site';

function stageSite(folder) {
	const files = ['index.html'];
	for (const entry of readdirSync('dist/assets', { withFileTypes: true })) {
		if (!entry.isFile() || !/^(?:[\w-]+-[\w-]+\.(?:js|css|png|mp3)|CREDITS-[\w-]+\.txt)$/.test(entry.name)) {
			throw new Error(`发现非预期文件，已停止发布：${entry.name}`);
		}
		files.push('assets/' + entry.name);
	}
	mkdirSync(join(folder, 'assets'));
	for (const file of files) {
		const source = join('dist', file);
		if (/\.(js|css|html)$/.test(file) && readFileSync(source, 'utf8').includes('sourceMappingURL')) {
			throw new Error(`发现源码映射，已停止发布：${file}`);
		}
		copyFileSync(source, join(folder, file));
	}
	writeFileSync(join(folder, '.nojekyll'), '');
	console.log(`已检查 ${files.length} 个网页文件，另附 .nojekyll。`);
}

function git(...args) {
	const output = join(temp, 'git-output');
	const fd = openSync(output, 'w');
	try {
		execFileSync('git', [
			'-c', 'core.autocrlf=false', '-c', 'user.name=BlackStyle7',
			'-c', 'user.email=BlackStyle7@users.noreply.github.com', ...args,
		], { cwd: folder, env: gitEnv, stdio: ['inherit', fd, 'inherit'] });
	} finally {
		closeSync(fd);
	}
	return readFileSync(output, 'utf8').trim();
}

function publish() {
	git('init', '--quiet', '-b', 'gh-pages');
	git('add', '-f', '--', 'index.html', 'assets', '.nojekyll');
	const tree = git('write-tree');
	const parents = [];
	if (mode === '--publish' && git('ls-remote', '--heads', remote, branch)) {
		git('fetch', '--quiet', '--no-tags', '--depth=1', remote, branch);
		if (git('log', '-1', '--format=%s', 'FETCH_HEAD') !== message) {
			throw new Error('远端 gh-pages 分支已有其他内容，已停止发布。');
		}
		if (tree === git('rev-parse', 'FETCH_HEAD^{tree}')) {
			console.log('页面没有变化，无需推送。');
			return;
		}
		parents.push('-p', 'FETCH_HEAD');
	}
	const commit = git('commit-tree', tree, ...parents, '-m', message);
	console.log(git('ls-tree', '--name-only', commit));
	if (mode === '--check') {
		console.log('本地提交检查通过，未连接 GitHub。');
		return;
	}
	git('push', remote, commit + ':' + branch);
	console.log('首次发布请在 GitHub Pages 设置中选择 gh-pages 分支的 / (root)。');
}

// 不继承调用方仓库的工作区、索引和对象目录。
const gitEnv = { ...process.env };
for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY']) {
	delete gitEnv[key];
}
const temp = mkdtempSync(join(tmpdir(), 'dusk-pages-'));
const folder = join(temp, 'site');
try {
	mkdirSync(folder);
	stageSite(folder);
	publish();
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
} finally {
	rmSync(temp, { recursive: true, force: true });
}

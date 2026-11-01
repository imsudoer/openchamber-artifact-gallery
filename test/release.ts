// Release automation contract: bump rules, changelog, dry-run and workflow wiring.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assertAutomationContract, changelogEntry, nextVersion, simulateRelease } from '../release.ts';

const root = resolve(import.meta.dir, '..');

const commit = (message: string, sha = 'a'.repeat(40)) => ({ sha, message });

// Pre-1.0: a feature bumps the minor, a fix bumps the patch, a break bumps the minor.
assert.deepEqual(
  nextVersion('0.3.0', [commit('feat: add immersive viewer')]),
  { version: '0.4.0', bump: 'minor' },
);
assert.deepEqual(
  nextVersion('0.3.0', [commit('fix: keep pinned view state')]),
  { version: '0.3.1', bump: 'patch' },
);
assert.deepEqual(
  nextVersion('0.3.0', [commit('feat!: drop legacy scope')]),
  { version: '0.4.0', bump: 'minor' },
);
assert.deepEqual(
  nextVersion('0.3.0', [commit('fix: change default scope\n\nBREAKING CHANGE: scope moved')]),
  { version: '0.4.0', bump: 'minor' },
);

// At 1.0.0 a break bumps the major; features and fixes keep their usual meaning.
assert.deepEqual(
  nextVersion('1.2.3', [commit('feat!: remove old export')]),
  { version: '2.0.0', bump: 'major' },
);
assert.deepEqual(
  nextVersion('1.2.3', [commit('feat: add export')]),
  { version: '1.3.0', bump: 'minor' },
);
assert.deepEqual(
  nextVersion('1.2.3', [commit('fix: repair export')]),
  { version: '1.2.4', bump: 'patch' },
);

// Non-releasable types do not open a release on their own.
for (const message of ['docs: describe the flow', 'chore: tidy scripts', 'test: cover the flow', 'ci: pin actions']) {
  assert.deepEqual(nextVersion('0.3.0', [commit(message)]), { version: '0.3.0', bump: 'none' });
}
assert.deepEqual(nextVersion('0.3.0', []), { version: '0.3.0', bump: 'none' });

// A feature wins over fixes; a break wins over everything.
assert.deepEqual(
  nextVersion('0.3.0', [commit('fix: one'), commit('feat: two'), commit('fix: three')]),
  { version: '0.4.0', bump: 'minor' },
);
assert.deepEqual(
  nextVersion('0.3.0', [commit('feat: one'), commit('fix!: two')]),
  { version: '0.4.0', bump: 'minor' },
);

// Changelog: per-version heading, configured sections, breaking note.
const entry = changelogEntry('0.4.0', 'v0.3.0', '2026-11-01', [
  commit('feat: add immersive viewer', '1'.repeat(40)),
  commit('fix: keep pinned view state', '2'.repeat(40)),
  commit('docs: explain filters', '3'.repeat(40)),
  commit('chore: tidy scripts', '4'.repeat(40)),
  commit('feat!: drop legacy scope', '5'.repeat(40)),
]);
assert.match(entry, /^## \[0\.4\.0\]\(https:\/\/github\.com\/sofianbll\/openchamber-artifact-gallery\/compare\/v0\.3\.0\.\.\.v0\.4\.0\) \(2026-11-01\)/);
assert.match(entry, /### ⚠ BREAKING CHANGES/);
assert.match(entry, /### Features/);
assert.match(entry, /### Bug Fixes/);
assert.match(entry, /### Documentation/);
assert.match(entry, /add immersive viewer/);
assert.match(entry, /keep pinned view state/);
assert.match(entry, /explain filters/);
assert.doesNotMatch(entry, /tidy scripts/);

// A revert-only release is a patch and still has a real changelog section, never an empty heading.
assert.deepEqual(nextVersion('0.3.0', [commit('revert: undo viewer')]), { version: '0.3.1', bump: 'patch' });
const revertEntry = changelogEntry('0.3.1', 'v0.3.0', '2026-11-01', [commit('revert: undo viewer', '6'.repeat(40))]);
assert.match(revertEntry, /### Reverts/);
assert.match(revertEntry, /undo viewer/);
assert.doesNotMatch(revertEntry, /^## .*\n\n$/m);

// Full dry-run from a release branch: pending bump, then the prepared state,
// with the repository left exactly as it was.
const repo = await mkdtemp(join(tmpdir(), 'gallery-release-'));
const git = (...args: string[]) => {
  const result = Bun.spawnSync(['git', ...args], { cwd: repo, stdout: 'pipe', stderr: 'pipe' });
  assert.equal(result.exitCode, 0, `git ${args.join(' ')}: ${result.stderr.toString()}`);
  return result.stdout.toString();
};
try {
  const write = async (path: string, contents: string) => writeFile(join(repo, path), contents);
  const versionFiles = async (version: string) => {
    await write('package.json', JSON.stringify({ name: 'fixture', version }, null, 2) + '\n');
    await write('.release-please-manifest.json', JSON.stringify({ '.': version }, null, 2) + '\n');
  };
  git('init', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  await versionFiles('0.3.0');
  await write('CHANGELOG.md', '# Changelog\n\n## 0.3.0 — 2026-10-28\n\n- Initial release.\n');
  git('add', '.');
  git('commit', '-m', 'chore: initial release');
  git('tag', 'v0.3.0');
  git('switch', '-c', 'release/v0.4.0');
  await write('feature.txt', 'viewer\n');
  git('add', '.');
  git('commit', '-m', 'feat: add immersive viewer');

  const before = git('status', '--porcelain');
  const pending = await simulateRelease({ cwd: repo, date: '2026-11-01' });
  assert.equal(pending.mode, 'pending');
  assert.equal(pending.bump, 'minor');
  assert.equal(pending.version, '0.4.0');
  assert.equal(pending.tag, 'v0.4.0');
  assert.equal(pending.releaseBranch, 'release/v0.4.0');
  assert.match(pending.changelog ?? '', /### Features/);
  assert.match(pending.changelog ?? '', /add immersive viewer/);
  assert.equal(git('status', '--porcelain'), before);
  assert.deepEqual(git('tag').trim().split('\n'), ['v0.3.0']);
  assert.equal(Bun.spawnSync(['bun', join(root, 'release.ts'), '--has-release'], { cwd: repo }).exitCode, 0);

  await versionFiles('0.4.0');
  await write('CHANGELOG.md', '# Changelog\n\n' + pending.changelog + '\n## 0.3.0 — 2026-10-28\n\n- Initial release.\n');
  git('add', '.');
  git('commit', '-m', 'chore: release 0.4.0');
  const prepared = await simulateRelease({ cwd: repo, date: '2026-11-01' });
  assert.equal(prepared.mode, 'prepared');
  assert.equal(prepared.version, '0.4.0');
  assert.equal(prepared.tag, 'v0.4.0');
  assert.match(prepared.changelog ?? '', /### Features/);
  assert.equal(git('status', '--porcelain'), '');
  assert.deepEqual(git('tag').trim().split('\n'), ['v0.3.0']);
  // A prepared release already has its version and changelog; only the release
  // branch workflow acts on it, so no new release PR is needed.
  assert.equal(Bun.spawnSync(['bun', join(root, 'release.ts'), '--has-release'], { cwd: repo }).exitCode, 1);
  const notes = Bun.spawnSync(['bun', join(root, 'release.ts'), '--notes'], { cwd: repo });
  assert.equal(notes.exitCode, 0);
  assert.match(notes.stdout.toString(), /### Features/);
  assert.match(notes.stdout.toString(), /add immersive viewer/);

  await versionFiles('0.2.0');
  await assert.rejects(() => simulateRelease({ cwd: repo }), /latest tag is v0\.3\.0/);
} finally {
  await rm(repo, { recursive: true, force: true });
}

// A revert-only dry-run produces a patch with a non-empty Reverts section.
const revertRepo = await mkdtemp(join(tmpdir(), 'gallery-revert-'));
try {
  const revertGit = (...args: string[]) => {
    const result = Bun.spawnSync(['git', ...args], { cwd: revertRepo, stdout: 'pipe', stderr: 'pipe' });
    assert.equal(result.exitCode, 0, `git ${args.join(' ')}: ${result.stderr.toString()}`);
    return result.stdout.toString();
  };
  revertGit('init', '-b', 'main');
  revertGit('config', 'user.email', 'test@example.com');
  revertGit('config', 'user.name', 'Test');
  await writeFile(join(revertRepo, 'package.json'), JSON.stringify({ name: 'fixture', version: '0.3.0' }, null, 2) + '\n');
  await writeFile(join(revertRepo, '.release-please-manifest.json'), JSON.stringify({ '.': '0.3.0' }, null, 2) + '\n');
  await writeFile(join(revertRepo, 'CHANGELOG.md'), '# Changelog\n\n## 0.3.0 — 2026-10-28\n\n- Initial release.\n');
  revertGit('add', '.');
  revertGit('commit', '-m', 'chore: initial release');
  revertGit('tag', 'v0.3.0');
  await writeFile(join(revertRepo, 'viewer.txt'), 'reverted\n');
  revertGit('add', '.');
  revertGit('commit', '-m', 'revert: undo viewer');
  const report = await simulateRelease({ cwd: revertRepo, date: '2026-11-01' });
  assert.equal(report.mode, 'pending');
  assert.equal(report.bump, 'patch');
  assert.equal(report.version, '0.3.1');
  assert.match(report.changelog ?? '', /### Reverts/);
  assert.match(report.changelog ?? '', /undo viewer/);
  assert.doesNotMatch(report.changelog ?? '', /^## .*\n\n$/m);
} finally {
  await rm(revertRepo, { recursive: true, force: true });
}

// The contract check is not vacuous: a weakened pre-1.0 rule must be rejected.
const contractRepo = await mkdtemp(join(tmpdir(), 'gallery-contract-'));
try {
  await cp(join(root, '.github'), join(contractRepo, '.github'), { recursive: true });
  await mkdir(join(contractRepo, 'docs/.vitepress'), { recursive: true });
  for (const file of ['release-please-config.json', '.release-please-manifest.json', 'package.json', 'CHANGELOG.md', 'CONTRIBUTING.md']) {
    await cp(join(root, file), join(contractRepo, file));
  }
  await cp(join(root, 'docs/.vitepress/config.ts'), join(contractRepo, 'docs/.vitepress/config.ts'));
  await cp(join(root, 'docs/development.md'), join(contractRepo, 'docs/development.md'));
  const config = JSON.parse(await readFile(join(contractRepo, 'release-please-config.json'), 'utf8'));
  config['bump-minor-pre-major'] = false;
  await writeFile(join(contractRepo, 'release-please-config.json'), JSON.stringify(config, null, 2));
  await assert.rejects(() => assertAutomationContract(contractRepo), /bump-minor-pre-major/);
} finally {
  await rm(contractRepo, { recursive: true, force: true });
}

// The checked-in automation must keep full Git Flow and tag main.
await assertAutomationContract(root);

console.log('Release bump rules, changelog, dry-run and automation contract passed.');

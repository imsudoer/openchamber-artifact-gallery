// Release-please dry-run and repository release contract checks.
// Reads only: no tag, branch, commit or file is written.
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const REPO_URL = 'https://github.com/sofianbll/openchamber-artifact-gallery';

// Types that may open a release on their own. Other conventional types still
// reach the changelog when a release happens, but never trigger one.
const RELEASABLE = new Set(['feat', 'feature', 'fix', 'perf', 'revert']);

const CHANGELOG_SECTIONS: Record<string, string> = {
  feat: 'Features',
  fix: 'Bug Fixes',
  perf: 'Performance',
  refactor: 'Refactoring',
  docs: 'Documentation',
  revert: 'Reverts',
};

export interface ReleaseCommit {
  sha: string;
  message: string;
}

export interface ParsedCommit extends ReleaseCommit {
  type: string;
  scope: string | null;
  breaking: boolean;
  description: string;
}

export interface Bump {
  version: string;
  bump: 'major' | 'minor' | 'patch' | 'none';
}

const HEADER = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/;

export function parseCommit(commit: ReleaseCommit): ParsedCommit | null {
  const [header, ...body] = commit.message.split('\n');
  const match = HEADER.exec(header.trim());
  if (!match) return null;
  const [, type, scope, bang, description] = match;
  const footer = body.join('\n');
  const breaking =
    bang === '!' || /(^|\n)BREAKING[ -]CHANGE:\s*\S/.test(footer);
  return {
    ...commit,
    type: type.toLowerCase(),
    scope: scope ?? null,
    breaking,
    description: description.trim(),
  };
}

function parseVersion(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Not a SemVer version: ${version}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareVersions(a: string, b: string): number {
  const [aMajor, aMinor, aPatch] = parseVersion(a);
  const [bMajor, bMinor, bPatch] = parseVersion(b);
  return aMajor - bMajor || aMinor - bMinor || aPatch - bPatch;
}

function bumpVersion(version: string, bump: Bump['bump']): string {
  const [major, minor, patch] = parseVersion(version);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
  return version;
}

export function nextVersion(
  current: string,
  commits: ReleaseCommit[],
  options: { bumpMinorPreMajor?: boolean } = {},
): Bump {
  const parsed = commits.map(parseCommit).filter((commit): commit is ParsedCommit => commit !== null);
  const releasable = parsed.filter(commit => commit.breaking || RELEASABLE.has(commit.type));
  if (releasable.length === 0) return { version: current, bump: 'none' };

  const [major] = parseVersion(current);
  const breaking = releasable.some(commit => commit.breaking);
  const feature = releasable.some(commit => commit.type === 'feat' || commit.type === 'feature');
  const bump: Bump['bump'] = breaking
    ? major === 0 && options.bumpMinorPreMajor !== false
      ? 'minor'
      : 'major'
    : feature
      ? 'minor'
      : 'patch';
  return { version: bumpVersion(current, bump), bump };
}

export function changelogEntry(
  version: string,
  previousTag: string | null,
  date: string,
  commits: ReleaseCommit[],
  repoUrl = REPO_URL,
): string {
  const parsed = commits.map(parseCommit).filter((commit): commit is ParsedCommit => commit !== null);
  const compare = previousTag ? `[${version}](${repoUrl}/compare/${previousTag}...v${version})` : version;
  const lines = [`## ${compare} (${date})`, ''];

  const breaking = parsed.filter(commit => commit.breaking);
  if (breaking.length > 0) {
    lines.push('### ⚠ BREAKING CHANGES', '');
    for (const commit of breaking) lines.push(`* ${commit.description} ([${commit.sha.slice(0, 7)}](${repoUrl}/commit/${commit.sha}))`);
    lines.push('');
  }

  for (const [type, section] of Object.entries(CHANGELOG_SECTIONS)) {
    const matching = parsed.filter(commit => commit.type === type);
    if (matching.length === 0) continue;
    lines.push(`### ${section}`, '');
    for (const commit of matching) lines.push(`* ${commit.description} ([${commit.sha.slice(0, 7)}](${repoUrl}/commit/${commit.sha}))`);
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}

export interface ReleaseReport {
  mode: 'none' | 'pending' | 'prepared';
  currentVersion: string;
  version: string | null;
  tag: string | null;
  releaseBranch: string | null;
  bump: Bump['bump'];
  previousTag: string | null;
  changelog: string | null;
  commits: ParsedCommit[];
}

function git(args: string[], cwd: string): string {
  const result = Bun.spawnSync(['git', ...args], { cwd, stdout: 'pipe', stderr: 'pipe' });
  if (result.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr.toString().trim()}`);
  }
  return result.stdout.toString();
}

function latestTag(cwd: string): string | null {
  try {
    return git(['describe', '--tags', '--abbrev=0'], cwd).trim() || null;
  } catch {
    return null;
  }
}

function parseLog(raw: string): ReleaseCommit[] {
  return raw
    .split('\x1e')
    .map(record => record.trim())
    .filter(Boolean)
    .map(record => {
      const [sha, subject, ...body] = record.split('\x1f');
      return { sha, message: [subject, ...body].join('\n').trim() };
    });
}

function commitsSince(cwd: string, from: string): ReleaseCommit[] {
  return parseLog(git(['log', '--format=%H%x1f%s%x1f%b%x1e', `${from}..HEAD`], cwd));
}

export async function simulateRelease(options: {
  cwd?: string;
  from?: string;
  date?: string;
  repoUrl?: string;
} = {}): Promise<ReleaseReport> {
  const cwd = resolve(options.cwd ?? process.cwd());
  const date = options.date ?? new Date().toISOString().slice(0, 10);
  const repoUrl = options.repoUrl ?? REPO_URL;
  const pkg = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8')) as { version: string };
  const manifest = JSON.parse(await readFile(join(cwd, '.release-please-manifest.json'), 'utf8')) as Record<string, string>;
  const changelog = await readFile(join(cwd, 'CHANGELOG.md'), 'utf8');
  const current = pkg.version;
  const manifestVersion = manifest['.'];
  if (manifestVersion !== current) {
    throw new Error(`package.json is ${current} but .release-please-manifest.json is ${manifestVersion}; release-please must update both.`);
  }

  const previousTag = options.from ?? latestTag(cwd);
  const currentTag = `v${current}`;
  const previousVersion = previousTag?.replace(/^v/, '') ?? null;
  if (previousTag !== null && previousVersion !== current) {
    if (compareVersions(current, previousVersion) < 0) {
      throw new Error(`package.json is ${current} but the latest tag is ${previousTag}; update the version before releasing.`);
    }
    const section = changelogSection(changelog, current);
    if (!section) {
      throw new Error(`Version ${current} is not tagged and has no CHANGELOG section; finish the release PR before releasing.`);
    }
    return {
      mode: 'prepared',
      currentVersion: current,
      version: current,
      tag: currentTag,
      releaseBranch: `release/${currentTag}`,
      bump: 'none',
      previousTag,
      changelog: section,
      commits: [],
    };
  }

  const commits = previousTag === null
    ? parseLog(git(['log', '--format=%H%x1f%s%x1f%b%x1e', 'HEAD'], cwd))
    : commitsSince(cwd, previousTag);
  const next = nextVersion(current, commits, { bumpMinorPreMajor: true });
  if (next.bump === 'none') {
    return {
      mode: 'none',
      currentVersion: current,
      version: null,
      tag: null,
      releaseBranch: null,
      bump: 'none',
      previousTag,
      changelog: null,
      commits: commits.map(parseCommit).filter((commit): commit is ParsedCommit => commit !== null),
    };
  }
  return {
    mode: 'pending',
    currentVersion: current,
    version: next.version,
    tag: `v${next.version}`,
    releaseBranch: `release/v${next.version}`,
    bump: next.bump,
    previousTag,
    changelog: changelogEntry(next.version, previousTag, date, commits, repoUrl),
    commits: commits.map(parseCommit).filter((commit): commit is ParsedCommit => commit !== null),
  };
}

export async function assertAutomationContract(cwd = process.cwd()): Promise<void> {
  const root = resolve(cwd);
  const read = (path: string) => readFile(join(root, path), 'utf8').catch(() => '');
  const json = async (path: string): Promise<Record<string, unknown>> => {
    try {
      return JSON.parse(await read(path)) as Record<string, unknown>;
    } catch {
      return {};
    }
  };

  const config = await json('release-please-config.json');
  const manifest = await json('.release-please-manifest.json');
  const pkg = await json('package.json');
  const releasePlease = await read('.github/workflows/release-please.yml');
  const releaseBranch = await read('.github/workflows/release-branch.yml');
  const releaseTag = await read('.github/workflows/release-tag.yml');
  const hotfix = await read('.github/workflows/hotfix-release-please.yml');
  const release = await read('.github/workflows/release.yml');
  const checks = await read('.github/workflows/checks.yml');
  const site = await read('docs/.vitepress/config.ts');
  const contributing = await read('CONTRIBUTING.md');
  const development = await read('docs/development.md');
  const changelog = await read('CHANGELOG.md');

  const violations: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) violations.push(message);
  };
  const pinned = /googleapis\/release-please-action@[0-9a-f]{40}/;

  check(config['release-type'] === 'node', 'release-please config must use release-type node');
  check(config['include-v-in-tag'] === true, 'release-please tags must keep the v prefix');
  check(config['include-component-in-tag'] === false, 'release-please tags must not include a component');
  check(config['bump-minor-pre-major'] === true, 'bump-minor-pre-major must keep breaking changes on the minor before 1.0.0');
  check(Boolean((config.packages as Record<string, unknown> | undefined)?.['.']), 'release-please config must declare the root package');
  const sections = (config['changelog-sections'] as Array<{ type?: string }> | undefined) ?? [];
  for (const type of ['feat', 'fix', 'perf', 'refactor', 'docs', 'revert']) {
    check(sections.some(section => section.type === type), `changelog-sections must include ${type}`);
  }
  check(typeof pkg.version === 'string' && /^\d+\.\d+\.\d+$/.test(pkg.version), 'package.json must declare a SemVer version');
  check(typeof pkg.version === 'string' && manifest['.'] === pkg.version, 'manifest version must equal package.json version');
  check(typeof pkg.version === 'string' && changelogSection(changelog, pkg.version) !== null, 'CHANGELOG must contain the current version section');

  check(/branches:\s*\[develop\]/.test(releasePlease), 'release-please must run on develop');
  check(/target-branch:\s*develop/.test(releasePlease), 'release-please release PRs must target develop');
  check(/skip-github-release:\s*true/.test(releasePlease), 'release-please on develop must not tag');
  check(pinned.test(releasePlease), 'release-please action must be pinned by commit SHA');

  check(/branches:\s*\[develop\]/.test(releaseBranch), 'release branch automation must run on develop');
  check(/release\/v/.test(releaseBranch), 'release branch automation must create release/vX.Y.Z');
  check(/--base main/.test(releaseBranch), 'release branches must open a PR to main');
  check(/git push origin/.test(releaseBranch), 'release branch automation must push the release branch');

  check(/branches:\s*\[main\]/.test(releaseTag), 'main tag workflow must run on main');
  check(/git tag -a/.test(releaseTag), 'main tag workflow must create an annotated tag');
  check(/git push origin/.test(releaseTag), 'main tag workflow must push the tag');
  check(/--base develop/.test(releaseTag), 'main tag workflow must open the develop back-merge');
  check(
    /autorelease: pending/.test(releaseTag) && /autorelease: tagged/.test(releaseTag),
    'main tag workflow must mark the merged release PR as tagged',
  );

  check(/types:\s*\[closed\]/.test(hotfix), 'hotfix automation must react to a merged PR');
  check(/hotfix\//.test(hotfix), 'hotfix automation must only run for hotfix branches');
  check(/target-branch:\s*main/.test(hotfix), 'hotfix release PRs must target main');
  check(/skip-github-release:\s*true/.test(hotfix), 'hotfix automation must not tag from release-please');
  check(pinned.test(hotfix), 'hotfix release-please action must be pinned by commit SHA');

  check(/tags:\s*\['v\*'\]/.test(release), 'release packaging must run on v* tags');
  check(/merge-base --is-ancestor/.test(release), 'release packaging must verify the tag is on main');
  check(/gh release create/.test(release), 'release packaging must create the GitHub release');
  check(/--notes-file/.test(release), 'release packaging must use per-version notes');
  check(/release\.ts --notes/.test(release), 'release packaging must extract the version section with the tested helper');
  check(!/--notes-file CHANGELOG\.md/.test(release), 'release packaging must not publish the whole changelog');
  check(/git diff --exit-code -- panel\/main\.js service\/main\.js/.test(release), 'release packaging must enforce bundle freshness');

  check(/branches:\s*\[main, develop\]/.test(checks), 'checks must run on main and develop');
  check(/srcExclude:\s*\[[^\]]*'specs\/\*\*'/.test(site), 'internal specs must be excluded from the public site');
  check(/srcExclude:\s*\[[^\]]*'adr\/\*\*'/.test(site), 'internal ADRs must be excluded from the public site');
  check(/release\/v/.test(contributing), 'CONTRIBUTING must document release branches');
  check(/hotfix\//.test(contributing), 'CONTRIBUTING must document hotfix branches');
  check(/bun run release:dry-run/.test(contributing), 'CONTRIBUTING must document the dry-run command');
  check(/bun test\/release\.ts/.test(contributing), 'CONTRIBUTING must document the release contract test');
  check(/bun run docs:build/.test(contributing), 'CONTRIBUTING must document the documentation build');
  check(/bump-minor-pre-major|SemVer/.test(contributing), 'CONTRIBUTING must document SemVer');
  check(/release:dry-run/.test(development), 'development docs must document the dry-run command');
  for (const module of ['src/transfer.ts', 'src/latest.ts', 'src/pins.ts', 'src/annotations.ts']) {
    check(development.includes(module), `development source map must list ${module}`);
  }

  if (violations.length > 0) {
    throw new Error(`Release automation contract violations:\n- ${violations.join('\n- ')}`);
  }
}

export function changelogSection(changelog: string, version: string): string | null {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp(`^## \\[?${escaped}\\]?(?=[\\s(]|$)`, 'm');
  const start = changelog.search(heading);
  if (start < 0) return null;
  const next = changelog.slice(start + 1).search(/^## /m);
  return (next < 0 ? changelog.slice(start) : changelog.slice(start, start + 1 + next)).trimEnd() + '\n';
}

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const hasRelease = args.includes('--has-release');
  const json = args.includes('--json');
  try {
    if (args.includes('--notes')) {
      const pkg = JSON.parse(await readFile('package.json', 'utf8')) as { version: string };
      const section = changelogSection(await readFile('CHANGELOG.md', 'utf8'), pkg.version);
      if (!section) {
        console.error(`No CHANGELOG section for ${pkg.version}.`);
        process.exit(1);
      }
      process.stdout.write(section);
      process.exit(0);
    }
    if (check) await assertAutomationContract(process.cwd());
    const report = await simulateRelease({
      from: argument('--from'),
      date: argument('--date'),
    });
    if (hasRelease) {
      if (report.mode !== 'pending') {
        console.error('No new release pull request is needed.');
        process.exit(1);
      }
      console.log(`pending: ${report.tag}`);
      process.exit(0);
    }
    if (json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`Release dry-run: ${report.mode}`);
      console.log(`current version: ${report.currentVersion}`);
      if (report.previousTag) console.log(`previous tag: ${report.previousTag}`);
      if (report.version) console.log(`next version: ${report.version} (${report.bump})`);
      if (report.tag) console.log(`tag: ${report.tag}`);
      if (report.releaseBranch) console.log(`release branch: ${report.releaseBranch}`);
      if (report.changelog) console.log(`\n${report.changelog}`);
      else console.log('No release-worthy commits; nothing would be tagged.');
    }
    if (check) console.log('Release automation contract: OK');
  } catch (error) {
    console.error(`Release dry-run failed: ${(error as Error).message}`);
    process.exit(1);
  }
}

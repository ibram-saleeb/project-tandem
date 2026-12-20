import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const MIN_ANDROIDX_CORE_VERSION = '1.17.0';
export const REQUIRED_ANDROIDX_CORE_DEP = `implementation 'androidx.core:core:${MIN_ANDROIDX_CORE_VERSION}'`;
export const MIN_ANDROID_BROWSER_HELPER_VERSION = '2.8.0';
export const WINDOW_COMPAT_IMPORT = 'import androidx.core.view.WindowCompat;';
export const ENABLE_EDGE_TO_EDGE_CALL = 'WindowCompat.enableEdgeToEdge(getWindow());';

function compareSemver(a, b) {
  const parse = (v) =>
    String(v)
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Ensures app/build.gradle declares androidx.core:core:1.17.0 (for WindowCompat.enableEdgeToEdge)
 * and upgrades com.google.androidbrowserhelper:androidbrowserhelper to at least 2.8.0.
 */
export function patchBuildGradleEdgeToEdge(gradleSource) {
  let updated = String(gradleSource);

  // 1. Upgrade any older androidbrowserhelper dependency below 2.8.0
  updated = updated.replace(
    /(com\.google\.androidbrowserhelper:androidbrowserhelper:)([0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.]+)?)/g,
    (match, prefix, version) => {
      if (compareSemver(version, MIN_ANDROID_BROWSER_HELPER_VERSION) < 0) {
        return `${prefix}${MIN_ANDROID_BROWSER_HELPER_VERSION}`;
      }
      return match;
    }
  );

  // 2. Ensure androidx.core:core:1.17.0 (or higher) is explicitly declared in dependencies {}
  const androidxCoreRegex =
    /(['"]androidx\.core:core(?:-ktx)?:)([0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.]+)?)(['"])/g;
  if (androidxCoreRegex.test(updated)) {
    updated = updated.replace(androidxCoreRegex, (match, prefix, version, suffix) => {
      if (compareSemver(version, MIN_ANDROIDX_CORE_VERSION) < 0) {
        return `${prefix}${MIN_ANDROIDX_CORE_VERSION}${suffix}`;
      }
      return match;
    });
  } else {
    const depsBlockRegex = /(dependencies\s*\{)/;
    if (!depsBlockRegex.test(updated)) {
      throw new Error('Could not find dependencies { block in app/build.gradle');
    }
    updated = updated.replace(depsBlockRegex, `$1\n    ${REQUIRED_ANDROIDX_CORE_DEP}`);
  }

  return updated;
}

/**
 * Patches Bubblewrap-generated LauncherActivity.java to:
 * 1. Import androidx.core.view.WindowCompat
 * 2. Call WindowCompat.enableEdgeToEdge(getWindow()) right after super.onCreate(savedInstanceState)
 * 3. Strip redundant setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED) blocks
 *    when orientation is unlocked ("default"), avoiding Android 16 (SDK 36) large-screen advisories.
 */
export function patchLauncherActivityEdgeToEdge(javaSource) {
  let updated = String(javaSource);

  // 1. Add WindowCompat import idempotently
  if (!updated.includes(WINDOW_COMPAT_IMPORT)) {
    const packageRegex = /(package\s+[A-Za-z0-9_.]+\s*;\r?\n)/;
    if (!packageRegex.test(updated)) {
      throw new Error('Could not find package declaration in LauncherActivity.java');
    }
    updated = updated.replace(packageRegex, `$1\n${WINDOW_COMPAT_IMPORT}\n`);
  }

  // 2. Inject WindowCompat.enableEdgeToEdge(getWindow()); right after super.onCreate(savedInstanceState);
  if (!updated.includes(ENABLE_EDGE_TO_EDGE_CALL)) {
    const superOnCreateRegex = /([ \t]*super\.onCreate\(savedInstanceState\);)/;
    if (!superOnCreateRegex.test(updated)) {
      throw new Error('Could not find super.onCreate(savedInstanceState); in LauncherActivity.java');
    }
    updated = updated.replace(superOnCreateRegex, (match) => {
      const indentMatch = match.match(/^([ \t]*)/);
      const indent = indentMatch ? indentMatch[1] : '        ';
      return `${match}\n${indent}${ENABLE_EDGE_TO_EDGE_CALL}`;
    });
  }

  // 3. Remove redundant unlocked orientation block when BOTH branches use SCREEN_ORIENTATION_UNSPECIFIED
  const redundantOrientationRegex =
    /(?:[ \t]*\/\/[^\r\n]*\r?\n)*[ \t]*if\s*\(\s*Build\.VERSION\.SDK_INT\s*>\s*Build\.VERSION_CODES\.O\s*\)\s*\{\s*setRequestedOrientation\(\s*ActivityInfo\.SCREEN_ORIENTATION_UNSPECIFIED\s*\);\s*\}\s*else\s*\{\s*setRequestedOrientation\(\s*ActivityInfo\.SCREEN_ORIENTATION_UNSPECIFIED\s*\);\s*\}\r?\n?/;
  if (redundantOrientationRegex.test(updated)) {
    updated = updated.replace(redundantOrientationRegex, '');

    if (!/\bActivityInfo\b/.test(updated.replace(/import\s+android\.content\.pm\.ActivityInfo\s*;/g, ''))) {
      updated = updated.replace(/[ \t]*import\s+android\.content\.pm\.ActivityInfo\s*;\r?\n?/g, '');
    }
    if (!/\bBuild\b/.test(updated.replace(/import\s+android\.os\.Build\s*;/g, ''))) {
      updated = updated.replace(/[ \t]*import\s+android\.os\.Build\s*;\r?\n?/g, '');
    }
  }

  return updated;
}

function findFileRecursive(dir, fileName) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFileRecursive(fullPath, fileName);
      if (found) return found;
    } else if (entry.isFile() && entry.name === fileName) {
      return fullPath;
    }
  }
  return null;
}

/**
 * Applies Android 15/16 edge-to-edge patches to a generated Bubblewrap Android TWA directory.
 */
export function patchTwaProjectDirectory(projectDir = process.cwd()) {
  const resolvedDir = path.resolve(projectDir);
  const buildGradlePath = path.join(resolvedDir, 'app', 'build.gradle');
  if (!fs.existsSync(buildGradlePath)) {
    throw new Error(`Missing app/build.gradle at ${buildGradlePath}`);
  }

  const javaRoot = path.join(resolvedDir, 'app', 'src', 'main', 'java');
  const launcherActivityPath = findFileRecursive(javaRoot, 'LauncherActivity.java');
  if (!launcherActivityPath) {
    throw new Error(`Missing LauncherActivity.java under ${javaRoot}`);
  }

  const originalGradle = fs.readFileSync(buildGradlePath, 'utf8');
  const patchedGradle = patchBuildGradleEdgeToEdge(originalGradle);
  const verifiedCoreMatch = patchedGradle.match(
    /['"]androidx\.core:core(?:-ktx)?:([0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.]+)?)['"]/
  );
  if (
    !verifiedCoreMatch ||
    compareSemver(verifiedCoreMatch[1], MIN_ANDROIDX_CORE_VERSION) < 0
  ) {
    throw new Error(
      `Failed to verify androidx.core:core>=${MIN_ANDROIDX_CORE_VERSION} in patched app/build.gradle`
    );
  }
  fs.writeFileSync(buildGradlePath, patchedGradle, 'utf8');

  const originalJava = fs.readFileSync(launcherActivityPath, 'utf8');
  const patchedJava = patchLauncherActivityEdgeToEdge(originalJava);
  if (!patchedJava.includes(ENABLE_EDGE_TO_EDGE_CALL)) {
    throw new Error('Failed to verify WindowCompat.enableEdgeToEdge(getWindow()); in LauncherActivity.java');
  }
  fs.writeFileSync(launcherActivityPath, patchedJava, 'utf8');

  return {
    buildGradlePath,
    launcherActivityPath
  };
}

const isMainModule =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const targetDir = process.argv[2] || process.cwd();
  const { buildGradlePath, launcherActivityPath } = patchTwaProjectDirectory(targetDir);
  console.log(`Patched Android 15/16 edge-to-edge support:`);
  console.log(`  - ${buildGradlePath}`);
  console.log(`  - ${launcherActivityPath}`);
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  MIN_ANDROIDX_CORE_VERSION,
  REQUIRED_ANDROIDX_CORE_DEP,
  MIN_ANDROID_BROWSER_HELPER_VERSION,
  WINDOW_COMPAT_IMPORT,
  ENABLE_EDGE_TO_EDGE_CALL,
  patchBuildGradleEdgeToEdge,
  patchLauncherActivityEdgeToEdge,
  patchTwaProjectDirectory
} from './patch-twa-edge-to-edge.js';

const BUBBLEWRAP_GRADLE_BASE = `apply plugin: 'com.android.application'

android {
    compileSdkVersion 36
    defaultConfig {
        applicationId "app.pages.project_tandem.twa"
        minSdkVersion 21
        targetSdkVersion 36
    }
}

dependencies {
    implementation fileTree(include: ['*.jar'], dir: 'libs')
    implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.6.2'
}
`;

const BUBBLEWRAP_LAUNCHER_UNLOCKED = `package app.pages.project_tandem.twa;

import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

public class LauncherActivity
        extends com.google.androidbrowserhelper.trusted.LauncherActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Setting an orientation crashes the app due to the transparent background on Android 8.0
        // Oreo and below. We only set the orientation on Oreo and above. This only affects the
        // fallback browser, and we will still respect the orientation in the web app.
        if (Build.VERSION.SDK_INT > Build.VERSION_CODES.O) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
    }

    @Override
    protected Uri getLaunchingUrl() {
        return super.getLaunchingUrl();
    }
}
`;

const BUBBLEWRAP_LAUNCHER_LOCKED_PORTRAIT = `package app.pages.project_tandem.twa;

import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

public class LauncherActivity
        extends com.google.androidbrowserhelper.trusted.LauncherActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT > Build.VERSION_CODES.O) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
    }
}
`;

describe('patchBuildGradleEdgeToEdge', () => {
  it('injects androidx.core:core:1.17.0 when missing and upgrades androidbrowserhelper 2.6.2 to 2.8.0', () => {
    const patched = patchBuildGradleEdgeToEdge(BUBBLEWRAP_GRADLE_BASE);

    expect(patched).toContain(REQUIRED_ANDROIDX_CORE_DEP);
    expect(patched).toContain(
      `com.google.androidbrowserhelper:androidbrowserhelper:${MIN_ANDROID_BROWSER_HELPER_VERSION}`
    );
    expect(patched).not.toContain('androidbrowserhelper:2.6.2');
  });

  it('upgrades older androidx.core:core:1.15.0 and androidx.core:core-ktx:1.16.0 to 1.17.0', () => {
    const coreGradle = `dependencies {
    implementation 'androidx.core:core:1.15.0'
    implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.8.0'
}`;
    const patchedCore = patchBuildGradleEdgeToEdge(coreGradle);
    expect(patchedCore).toContain(`'androidx.core:core:${MIN_ANDROIDX_CORE_VERSION}'`);
    expect(patchedCore).not.toContain('1.15.0');

    const ktxGradle = `dependencies {
    implementation "androidx.core:core-ktx:1.16.0"
    implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.8.0'
}`;
    const patchedKtx = patchBuildGradleEdgeToEdge(ktxGradle);
    expect(patchedKtx).toContain(`"androidx.core:core-ktx:${MIN_ANDROIDX_CORE_VERSION}"`);
    expect(patchedKtx).not.toContain('1.16.0');
  });

  it('preserves higher androidx.core (1.18.0) and higher androidbrowserhelper (2.8.0 / 2.9.1) versions untouched', () => {
    const modernGradle = `dependencies {
    implementation 'androidx.core:core:1.18.0'
    implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.9.1'
}`;
    const patched = patchBuildGradleEdgeToEdge(modernGradle);

    expect(patched).toBe(modernGradle);
    expect(patched).toContain("'androidx.core:core:1.18.0'");
    expect(patched).toContain('androidbrowserhelper:2.9.1');
    expect(patched).not.toContain('1.17.0');
  });

  it('is idempotent on repeated calls', () => {
    const once = patchBuildGradleEdgeToEdge(BUBBLEWRAP_GRADLE_BASE);
    const twice = patchBuildGradleEdgeToEdge(once);

    expect(twice).toBe(once);
    const coreMatches = twice.match(/androidx\.core:core/g) || [];
    expect(coreMatches).toHaveLength(1);
  });

  it('throws a clear error when dependencies { block is missing', () => {
    const brokenGradle = `apply plugin: 'com.android.application'
android {
    compileSdkVersion 36
}`;
    expect(() => patchBuildGradleEdgeToEdge(brokenGradle)).toThrow(
      /Could not find dependencies \{ block in app\/build\.gradle/
    );
  });
});

describe('patchLauncherActivityEdgeToEdge', () => {
  it('imports WindowCompat, injects enableEdgeToEdge after super.onCreate, strips redundant unlocked orientation block, and cleans unused imports', () => {
    const patched = patchLauncherActivityEdgeToEdge(BUBBLEWRAP_LAUNCHER_UNLOCKED);

    expect(patched).toContain(WINDOW_COMPAT_IMPORT);
    expect(patched).toContain(
      `        super.onCreate(savedInstanceState);\n        ${ENABLE_EDGE_TO_EDGE_CALL}`
    );
    expect(patched).not.toContain('setRequestedOrientation');
    expect(patched).not.toContain('SCREEN_ORIENTATION_UNSPECIFIED');
    expect(patched).not.toContain('import android.content.pm.ActivityInfo;');
    expect(patched).not.toContain('import android.os.Build;');
  });

  it('preserves explicit locked orientation (SCREEN_ORIENTATION_PORTRAIT) and keeps ActivityInfo and Build imports', () => {
    const patched = patchLauncherActivityEdgeToEdge(BUBBLEWRAP_LAUNCHER_LOCKED_PORTRAIT);

    expect(patched).toContain(WINDOW_COMPAT_IMPORT);
    expect(patched).toContain(
      `        super.onCreate(savedInstanceState);\n        ${ENABLE_EDGE_TO_EDGE_CALL}`
    );
    expect(patched).toContain('setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);');
    expect(patched).toContain('import android.content.pm.ActivityInfo;');
    expect(patched).toContain('import android.os.Build;');
  });

  it('keeps Build import if referenced elsewhere in the class after stripping redundant orientation block', () => {
    const javaWithOtherBuildUsage = BUBBLEWRAP_LAUNCHER_UNLOCKED.replace(
      'return super.getLaunchingUrl();',
      'String sdk = String.valueOf(Build.VERSION.SDK_INT);\n        return super.getLaunchingUrl();'
    );
    const patched = patchLauncherActivityEdgeToEdge(javaWithOtherBuildUsage);

    expect(patched).not.toContain('setRequestedOrientation');
    expect(patched).not.toContain('import android.content.pm.ActivityInfo;');
    expect(patched).toContain('import android.os.Build;');
  });

  it('is idempotent on repeated calls', () => {
    const once = patchLauncherActivityEdgeToEdge(BUBBLEWRAP_LAUNCHER_UNLOCKED);
    const twice = patchLauncherActivityEdgeToEdge(once);

    expect(twice).toBe(once);
    expect((twice.match(/WindowCompat\.enableEdgeToEdge\(getWindow\(\)\);/g) || [])).toHaveLength(1);
    expect((twice.match(/import androidx\.core\.view\.WindowCompat;/g) || [])).toHaveLength(1);
  });

  it('throws clear errors when package declaration or super.onCreate(savedInstanceState); is missing', () => {
    const noPackage = `import android.os.Bundle;
public class LauncherActivity {
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }
}`;
    expect(() => patchLauncherActivityEdgeToEdge(noPackage)).toThrow(
      /Could not find package declaration in LauncherActivity\.java/
    );

    const noSuperOnCreate = `package app.pages.project_tandem.twa;
public class LauncherActivity {
    protected void onCreate() {}
}`;
    expect(() => patchLauncherActivityEdgeToEdge(noSuperOnCreate)).toThrow(
      /Could not find super\.onCreate\(savedInstanceState\); in LauncherActivity\.java/
    );
  });
});

describe('patchTwaProjectDirectory', () => {
  it('end-to-end patches app/build.gradle and LauncherActivity.java inside a generated TWA project directory', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tandem-twa-patch-'));
    try {
      const gradlePath = path.join(tmpDir, 'app', 'build.gradle');
      const launcherPath = path.join(
        tmpDir,
        'app',
        'src',
        'main',
        'java',
        'app',
        'pages',
        'project_tandem',
        'twa',
        'LauncherActivity.java'
      );

      fs.mkdirSync(path.dirname(gradlePath), { recursive: true });
      fs.mkdirSync(path.dirname(launcherPath), { recursive: true });
      fs.writeFileSync(gradlePath, BUBBLEWRAP_GRADLE_BASE, 'utf8');
      fs.writeFileSync(launcherPath, BUBBLEWRAP_LAUNCHER_UNLOCKED, 'utf8');

      const result = patchTwaProjectDirectory(tmpDir);
      expect(result.buildGradlePath).toBe(gradlePath);
      expect(result.launcherActivityPath).toBe(launcherPath);

      const patchedGradle = fs.readFileSync(gradlePath, 'utf8');
      const patchedJava = fs.readFileSync(launcherPath, 'utf8');

      expect(patchedGradle).toContain(REQUIRED_ANDROIDX_CORE_DEP);
      expect(patchedGradle).toContain(
        `com.google.androidbrowserhelper:androidbrowserhelper:${MIN_ANDROID_BROWSER_HELPER_VERSION}`
      );
      expect(patchedJava).toContain(WINDOW_COMPAT_IMPORT);
      expect(patchedJava).toContain(ENABLE_EDGE_TO_EDGE_CALL);
      expect(patchedJava).not.toContain('setRequestedOrientation');

      // Re-running patchTwaProjectDirectory is idempotent
      patchTwaProjectDirectory(tmpDir);
      expect(fs.readFileSync(gradlePath, 'utf8')).toBe(patchedGradle);
      expect(fs.readFileSync(launcherPath, 'utf8')).toBe(patchedJava);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('throws clear errors when app/build.gradle or LauncherActivity.java is missing', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tandem-twa-missing-'));
    try {
      expect(() => patchTwaProjectDirectory(tmpDir)).toThrow(/Missing app\/build\.gradle/);

      const gradlePath = path.join(tmpDir, 'app', 'build.gradle');
      fs.mkdirSync(path.dirname(gradlePath), { recursive: true });
      fs.writeFileSync(gradlePath, BUBBLEWRAP_GRADLE_BASE, 'utf8');

      expect(() => patchTwaProjectDirectory(tmpDir)).toThrow(/Missing LauncherActivity\.java/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

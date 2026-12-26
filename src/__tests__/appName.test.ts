/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';

import { name } from '../../app.json';

const read = (path: string): string => readFileSync(join(__dirname, '../..', path), 'utf8');

// A mismatch builds fine and then shows a blank screen or crashes at launch.
it.each([
  [
    'Android',
    'android/app/src/main/java/com/syzygyhub/example/MainActivity.kt',
    /getMainComponentName\(\): String = "([^"]+)"/,
  ],
  ['iOS', 'ios/SyzygyExample/SceneDelegate.swift', /withModuleName: "([^"]+)"/],
])('registers the JS app under the name %s asks for', (_, file, pattern) => {
  expect(read(file).match(pattern)?.[1]).toBe(name);
  expect(read('index.js')).toContain('registerComponent(appName,');
});

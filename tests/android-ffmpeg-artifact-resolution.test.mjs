import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const workflow = await readFile(new URL('../.github/workflows/android-apk.yml', import.meta.url), 'utf8')

test('Android PR build verifies the fallback FFmpegKitNext artifact by run', () => {
  assert.match(workflow, /FALLBACK_RUN_ID="50699739564"/)
  assert.match(workflow, /actions\/runs\/\$\{FALLBACK_RUN_ID\}\/artifacts/)
  assert.match(workflow, /select\(\.name == "ffmpeg-kit-next-android-maven-arm64-v9\.0\.0" and \.expired == false\)/)
  assert.match(workflow, /RUN_ID="\$FALLBACK_RUN_ID"/)
  assert.match(workflow, /uses: actions\/download-artifact@v4/)
  assert.match(workflow, /Official FFmpegKitNext AAR is ready for Gradle packaging/)
})

// Keep this regression file on the Android workflow's PR path filter.

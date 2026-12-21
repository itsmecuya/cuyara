import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const workflow = await readFile(new URL('../.github/workflows/android-apk.yml', import.meta.url), 'utf8')
const gradle = await readFile(new URL('../android/app/build.gradle', import.meta.url), 'utf8')

test('Android builds resolve and download FFmpegKitNext for every event except artifact-producing workflow_run', () => {
  assert.match(workflow, /github\.event_name != 'workflow_run'/)
  assert.match(workflow, /FALLBACK_RUN_ID="50699739564"/)
  assert.match(workflow, /actions\/runs\/\$\{FALLBACK_RUN_ID\}\/artifacts/)
  assert.match(workflow, /select\(\.name == "ffmpeg-kit-next-android-maven-arm64-v9\.0\.0" and \.expired == false\)/)
  assert.match(workflow, /RUN_ID="\$FALLBACK_RUN_ID"/)
  assert.match(workflow, /uses: actions\/download-artifact@v4/)
  assert.match(workflow, /Require and verify FFmpegKitNext local Maven repository/)
  assert.match(workflow, /FFmpegKitNext AAR is mandatory/)
  assert.match(workflow, /FFmpegKitNext Maven POM is missing/)
})

test('Android Gradle configuration fails closed when FFmpegKitNext AAR is missing', () => {
  assert.match(gradle, /if \(!ffmpegKitNextAar\.exists\(\) \|\| ffmpegKitNextAar\.length\(\) == 0\)/)
  assert.match(gradle, /FFmpegKitNext AAR wajib tersedia/)
  assert.match(gradle, /implementation\("com\.arthenica:ffmpeg-kit-next:9\.0\.0"\)/)
})

test('manual Android build downloads the required native libnode artifact by default', () => {
  assert.match(workflow, /github\.event_name != 'workflow_dispatch' \|\| inputs\.libnode_run_id != '' \|\| inputs\.require_native_libnode/)
  assert.match(workflow, /RUN_ID: \$\{\{ inputs\.libnode_run_id \|\| '50567794644' \}\}/)
  assert.match(workflow, /cuyara-libnode-android-arm64/)
  assert.match(workflow, /sha256sum -c libnode\.so\.sha256/)
})

test('CodeQL Kotlin autobuild provisions FFmpegKitNext before analysis', async () => {
  const codeql = await readFile(new URL('../.github/workflows/codeql.yml', import.meta.url), 'utf8')
  assert.match(codeql, /matrix\.language == 'java-kotlin'/)
  assert.match(codeql, /Resolve FFmpegKitNext artifact for Kotlin analysis/)
  assert.match(codeql, /Download FFmpegKitNext for Kotlin CodeQL autobuild/)
  assert.match(codeql, /Verify FFmpegKitNext for Kotlin CodeQL autobuild/)
  assert.match(codeql, /actions\/download-artifact@v4/)
  assert.ok(codeql.indexOf('Download FFmpegKitNext for Kotlin CodeQL autobuild') < codeql.indexOf('Initialize CodeQL'))
})

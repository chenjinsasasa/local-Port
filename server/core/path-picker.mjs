import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const HELPER_ROOT = path.join(
  os.homedir(),
  'Library',
  'Application Support',
  'Port Atlas',
  'native-picker',
)
const APP_PATH = path.join(HELPER_ROOT, 'Picker.app')
const CONTENTS_PATH = path.join(APP_PATH, 'Contents')
const MACOS_PATH = path.join(CONTENTS_PATH, 'MacOS')
const RESOURCES_PATH = path.join(CONTENTS_PATH, 'Resources')
const EXECUTABLE_PATH = path.join(MACOS_PATH, 'picker')
const SOURCE_PATH = path.join(HELPER_ROOT, 'Picker.swift')
const INFO_PLIST_PATH = path.join(CONTENTS_PATH, 'Info.plist')
const INFO_STRINGS_PATH = path.join(RESOURCES_PATH, 'zh-Hans.lproj', 'InfoPlist.strings')
const LOCALIZABLE_STRINGS_PATH = path.join(RESOURCES_PATH, 'zh-Hans.lproj', 'Localizable.strings')
const RESULT_PATH = path.join(HELPER_ROOT, 'picker-result.txt')
const VERSION_PATH = path.join(HELPER_ROOT, 'picker-version.txt')
const HELPER_VERSION = '2'

const INFO_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key>
  <string>picker</string>
  <key>CFBundleIdentifier</key>
  <string>local.portatlas.picker</string>
  <key>CFBundleName</key>
  <string>PortAtlasPicker</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>CFBundleDevelopmentRegion</key>
  <string>zh-Hans</string>
  <key>CFBundleLocalizations</key>
  <array>
    <string>zh-Hans</string>
  </array>
  <key>LSUIElement</key>
  <true/>
  <key>NSPrincipalClass</key>
  <string>NSApplication</string>
</dict>
</plist>
`

const INFO_PLIST_STRINGS = `"CFBundleName" = "项目目录选择";
"CFBundleDisplayName" = "项目目录选择";
`

const LOCALIZABLE_STRINGS = `"PICKER_PROMPT" = "选择";
"PICKER_MESSAGE" = "选择一个项目目录";
`

const SWIFT_SOURCE = `
import AppKit
import Foundation

let app = NSApplication.shared
app.setActivationPolicy(.accessory)

let arguments = CommandLine.arguments
let resultPath = arguments.count > 1 ? arguments[1] : ""

let panel = NSOpenPanel()
panel.canChooseFiles = false
panel.canChooseDirectories = true
panel.allowsMultipleSelection = false
panel.canCreateDirectories = false
panel.prompt = NSLocalizedString("PICKER_PROMPT", comment: "")
panel.message = NSLocalizedString("PICKER_MESSAGE", comment: "")

NSApp.activate(ignoringOtherApps: true)

let result = panel.runModal()

let output: String
if result == .OK, let url = panel.url {
  output = "OK::" + url.path
} else {
  output = "CANCELED"
}

if !resultPath.isEmpty {
  try? output.write(to: URL(fileURLWithPath: resultPath), atomically: true, encoding: .utf8)
} else {
  print(output)
}

NSApp.terminate(nil)
`

export async function pickDirectory() {
  await ensureNativePicker()

  const output = await execNativePicker()
  const text = output.trim()

  if (!text || text === 'CANCELED') {
    return {
      ok: false,
      canceled: true,
      rootPath: '',
      message: '已取消目录选择',
    }
  }

  if (!text.startsWith('OK::')) {
    throw new Error(`目录选择返回异常：${text}`)
  }

  return {
    ok: true,
    canceled: false,
    rootPath: text.slice(4),
    message: '已选择项目目录',
  }
}

export function readCommonProjectRoots() {
  return []
}

async function ensureNativePicker() {
  if (existsSync(EXECUTABLE_PATH) && readHelperVersion() === HELPER_VERSION) {
    return
  }

  mkdirSync(MACOS_PATH, { recursive: true })
  mkdirSync(path.dirname(INFO_STRINGS_PATH), { recursive: true })

  writeFileSync(INFO_PLIST_PATH, INFO_PLIST, 'utf8')
  writeFileSync(INFO_STRINGS_PATH, INFO_PLIST_STRINGS, 'utf8')
  writeFileSync(LOCALIZABLE_STRINGS_PATH, LOCALIZABLE_STRINGS, 'utf8')
  writeFileSync(SOURCE_PATH, SWIFT_SOURCE, 'utf8')

  await compileNativePicker()
  writeFileSync(VERSION_PATH, HELPER_VERSION, 'utf8')
}

function compileNativePicker() {
  return new Promise((resolve, reject) => {
    execFile(
      'swiftc',
      ['-o', EXECUTABLE_PATH, SOURCE_PATH, '-framework', 'AppKit'],
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr?.trim() || stdout?.trim() || error.message || '编译目录选择器失败'))
          return
        }

        resolve()
      },
    )
  })
}

function execNativePicker() {
  return new Promise((resolve, reject) => {
    writeFileSync(RESULT_PATH, '', 'utf8')
    execFile('open', ['-W', APP_PATH, '--args', RESULT_PATH], (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr?.trim() || stdout?.trim() || error.message || '打开目录选择器失败'))
        return
      }

      try {
        const result = existsSync(RESULT_PATH) ? readResultFile() : ''
        resolve(result)
      } catch (readError) {
        reject(readError)
      }
    })
  })
}

function readResultFile() {
  return readFileSync(RESULT_PATH, 'utf8')
}

function readHelperVersion() {
  if (!existsSync(VERSION_PATH)) {
    return ''
  }

  return readFileSync(VERSION_PATH, 'utf8').trim()
}

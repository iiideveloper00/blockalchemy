import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function writeAssetLinks(out, certificate) {
  const directory = resolve(out, '.well-known')
  const path = resolve(directory, 'assetlinks.json')
  rmSync(path, { force: true })
  if (!certificate?.trim()) return
  const fingerprints = [...new Set(certificate.split(',').map(part => part.trim().toUpperCase()))]
  if (fingerprints.some(value => !/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(value)))
    throw Error('ANDROID_CERT_SHA256 must contain comma-separated SHA-256 certificate fingerprints')
  const manifest = JSON.parse(readFileSync(new URL('../android/twa-manifest.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''))
  mkdirSync(directory, { recursive: true })
  writeFileSync(path, JSON.stringify([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: manifest.packageId, sha256_cert_fingerprints: fingerprints },
  }], null, 2) + '\n')
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  writeAssetLinks(process.argv[2] ?? 'dist', process.env.ANDROID_CERT_SHA256)

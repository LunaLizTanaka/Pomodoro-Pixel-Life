import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ASSET_RELATIVE_PATH = 'assets/characters/samples/HairSample_Female.vrm';
const ASSET_PATH = resolve(REPOSITORY_ROOT, ASSET_RELATIVE_PATH);
const TEMP_PATH = `${ASSET_PATH}.download`;
const SOURCE_URL = 'https://raw.githubusercontent.com/madjin/vrm-samples/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Female.vrm';
const EXPECTED_SIZE = 17_518_216;
const EXPECTED_GIT_BLOB_SHA1 = '0e5235f9a7972fbcbceb74960479b208c27a8707';
const FORCE = process.argv.includes('--force');

function gitBlobSha1(bytes) {
  const header = Buffer.from(`blob ${bytes.length}\\0`, 'utf8');
  return createHash('sha1').update(header).update(bytes).digest('hex');
}

async function readExistingAsset() {
  try {
    return await readFile(ASSET_PATH);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

async function main() {
  const existing = await readExistingAsset();
  if (existing) {
    const existingHash = gitBlobSha1(existing);
    if (existing.length === EXPECTED_SIZE && existingHash === EXPECTED_GIT_BLOB_SHA1) {
      console.log(`Asset já instalado e verificado: ${ASSET_RELATIVE_PATH}`);
      return;
    }
    if (!FORCE) {
      throw new Error(`Já existe um arquivo diferente em ${ASSET_RELATIVE_PATH}. Preservei o arquivo; use --force somente se deseja substituí-lo.`);
    }
  }

  console.log('Baixando o modelo VRM de origem pública...');
  const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) {
    throw new Error(`Download falhou: HTTP ${response.status} ${response.statusText}`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length !== EXPECTED_SIZE) {
    throw new Error(`Tamanho inesperado: ${bytes.length} bytes; esperado ${EXPECTED_SIZE}. O arquivo não foi instalado.`);
  }

  const actualHash = gitBlobSha1(bytes);
  if (actualHash !== EXPECTED_GIT_BLOB_SHA1) {
    throw new Error(`Hash Git divergente: ${actualHash}. O arquivo não foi instalado.`);
  }

  await mkdir(dirname(ASSET_PATH), { recursive: true });
  await writeFile(TEMP_PATH, bytes, { flag: 'w' });
  await rename(TEMP_PATH, ASSET_PATH);
  console.log(`Instalação concluída: ${ASSET_RELATIVE_PATH} (${bytes.length} bytes).`);
  console.log(`Git blob SHA-1 verificado: ${actualHash}`);
}

main().catch(async (error) => {
  try {
    await unlink(TEMP_PATH);
  } catch {
    // Não há arquivo temporário para remover.
  }
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

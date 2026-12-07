'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function run(command, dir) {
  const r = spawnSync(command, { cwd: dir, shell: true, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

function parseTestSummary(output) {
  const testsMatch = output.match(/(?:ℹ|#)\s*tests\s+(\d+)/);
  const passMatch = output.match(/(?:ℹ|#)\s*pass\s+(\d+)/);
  const failMatch = output.match(/(?:ℹ|#)\s*fail\s+(\d+)/);
  return {
    tests: testsMatch ? Number(testsMatch[1]) : null,
    pass: passMatch ? Number(passMatch[1]) : null,
    fail: failMatch ? Number(failMatch[1]) : null,
  };
}

function findIgnoredEntries(dir) {
  const res = run('git status --ignored --short', dir);
  if (res.code !== 0) {
    return [];
  }
  return res.out
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.startsWith('!! '))
    .map(line => line.slice(3).trim());
}

function checkRepoBeforeHandoff(targetDir) {
  const resolvedDir = path.resolve(targetDir || process.cwd());
  const errors = [];

  console.log(`Kiểm tra trước khi giao việc: ${resolvedDir}`);

  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    console.log('[CHẶN] Thư mục không tồn tại hoặc không phải thư mục.');
    return 1;
  }

  const statusRes = run('git status --short', resolvedDir);
  if (statusRes.code !== 0) {
    console.log('[CHẶN] Không phải repo Git hợp lệ.');
    return 1;
  }
  console.log('[ĐẠT] Là repo Git hợp lệ.');

  const logRes = run('git log -n 1 --oneline', resolvedDir);
  if (logRes.code !== 0 || logRes.out.trim() === '') {
    console.log('[CHẶN] Repo chưa có commit nào.');
    errors.push('no-commit');
  } else {
    console.log(`[ĐẠT] Đã có commit: ${logRes.out.trim()}`);
  }

  if (statusRes.out.trim() !== '') {
    console.log('[CHẶN] Working tree chưa sạch (git status --short có thay đổi):');
    console.log(statusRes.out.trimEnd());
    errors.push('dirty-tree');
  } else {
    console.log('[ĐẠT] Working tree sạch (git status --short trống).');
  }

  const ignoredEntries = findIgnoredEntries(resolvedDir);
  if (ignoredEntries.length > 0) {
    console.log(`[NHẮC] Có mục bị .gitignore bỏ qua (không chặn): ${ignoredEntries.join(', ')}`);
  }

  const testRes = run('npm test', resolvedDir);
  const summary = parseTestSummary(testRes.out);
  if (testRes.code !== 0) {
    console.log(`[CHẶN] npm test thất bại (mã thoát ${testRes.code}).`);
    errors.push('test-failed');
  } else if (summary.tests === null || summary.tests < 1) {
    console.log(`[CHẶN] npm test không chạy được test nào (tests: ${summary.tests === null ? 'không rõ' : summary.tests}).`);
    errors.push('no-tests-run');
  } else if (summary.fail === null || summary.fail > 0) {
    console.log(`[CHẶN] npm test có lỗi (tests: ${summary.tests}, pass: ${summary.pass}, fail: ${summary.fail}).`);
    errors.push('test-fail-count');
  } else {
    console.log(`[ĐẠT] npm test: ${summary.tests} test chạy, ${summary.pass} qua, ${summary.fail} lỗi.`);
  }

  if (errors.length > 0) {
    console.log('Kết luận: CHƯA ĐƯỢC GIAO VIỆC.');
    return 1;
  }

  console.log('Kết luận: ĐƯỢC PHÉP GIAO VIỆC.');
  return 0;
}

if (require.main === module) {
  const exitCode = checkRepoBeforeHandoff(process.argv[2]);
  process.exit(exitCode);
}

module.exports = { run, parseTestSummary, findIgnoredEntries, checkRepoBeforeHandoff };

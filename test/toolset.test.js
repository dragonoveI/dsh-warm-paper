import test from 'node:test'
import assert from 'node:assert/strict'

import { FAMILY_ORDER, familyOf, kits } from '../lib/toolset.js'

test('explicit overrides beat the prefix rules', () => {
  // The prefix rule `^create` used to file this under 文件.
  assert.equal(familyOf('create_goal'), '任务')
  assert.equal(familyOf('update_goal'), '任务')
  assert.equal(familyOf('get_goal'), '任务')
  // These never matched any prefix and used to land in 其他.
  assert.equal(familyOf('list_agents'), '子代理')
  assert.equal(familyOf('send_message'), '子代理')
  assert.equal(familyOf('team_task_update'), '团队')
  assert.equal(familyOf('office_render'), '文档')
})

test('prefix rules still cover tools we have never seen', () => {
  assert.equal(familyOf('mcp__filesystem__read_file'), 'MCP')
  assert.equal(familyOf('ego_click'), '浏览器 · ego')
  assert.equal(familyOf('pwsh'), '终端')
  assert.equal(familyOf('bash'), '终端')
  assert.equal(familyOf('read'), '文件')
  assert.equal(familyOf('write'), '文件')
  assert.equal(familyOf('web_search'), '网络')
  assert.equal(familyOf('schedule_create'), '任务')
  assert.equal(familyOf('plugin_manager'), '编排与插件')
  assert.equal(familyOf('some_future_tool'), '其他')
})

test('family order is stable and complete', () => {
  assert.equal(new Set(FAMILY_ORDER).size, FAMILY_ORDER.length)
  assert.ok(FAMILY_ORDER.indexOf('文件') < FAMILY_ORDER.indexOf('其他'))
  for (const family of ['文件', '终端', '网络', '任务', '子代理', 'MCP']) {
    assert.ok(FAMILY_ORDER.includes(family), `${family} missing from FAMILY_ORDER`)
  }
})

test('kits only name tools that exist in this session', () => {
  const k = kits(['read', 'pwsh', 'ego_click', 'write'])
  assert.deepEqual(k.readonly, ['read'])
  assert.deepEqual(k.lean, ['read', 'write', 'pwsh'])
})

test('kits are empty when none of the kit tools are present', () => {
  const k = kits(['ego_click'])
  assert.deepEqual(k.readonly, [])
  assert.deepEqual(k.lean, [])
})

// WorkBuddy 云服务唯一客户端实例：数据库 / 登录 / 存储 / 大模型共用此实例
const { createMiniProgramWorkBuddyCloud } = require('@tencent-ai/workbuddy-cloud-sdk/miniprogram')
const { createDiagnosticWx } = require('./workbuddy-cloud-diagnostics')

// publicConfig 为服务端下发的可公开配置，endpoint 必须由它提供，不可硬编码其它域名
const publicConfig = {
    endpoint: 'https://mp-api.app.workbuddy.host',
    publishableKey: 'wbpk_So7qHir7XqEsW0146W2wrq_Jz4evim0LRMihke772Hzh6FOnE2YyKr6',
    workBuddyOAuthClientId: 'cb_jq6QyEPkOkJXPcpz0JxS_wbapp_So7qHir7XqEsW0146W2wrq',
}

const cloud = createMiniProgramWorkBuddyCloud({
    endpoint: publicConfig.endpoint,
    publishableKey: publicConfig.publishableKey,
    workBuddyOAuthClientId: publicConfig.workBuddyOAuthClientId,
    wx: createDiagnosticWx(wx),
})

module.exports = { cloud }

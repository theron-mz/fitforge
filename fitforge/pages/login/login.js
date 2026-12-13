Page({
    onSignedIn() {
        getApp().resetSession()
        wx.showToast({ title: '登录成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 600)
    },
})

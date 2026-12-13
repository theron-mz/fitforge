const { store } = require('../../utils/store')

Page({
    data: {
        categories: ['全部', '胸', '背', '肩', '腿', '手臂', '核心'],
        category: '全部',
        exercises: [],
        loading: true,
    },

    onShow() { this.load() },

    async load() {
        this.setData({ loading: true })
        const res = await store.listExercises(this.data.category)
        this.setData({ exercises: res.data || [], loading: false })
    },

    switchCategory(e) {
        this.setData({ category: e.currentTarget.dataset.cat }, () => this.load())
    },

    async goAdd() {
        const res = await getApp().ensureSession()
        if (!res || !res.data) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            wx.navigateTo({ url: '/pages/login/login' })
            return
        }
        wx.navigateTo({ url: '/pages/exercise-detail/exercise-detail?mode=create' })
    },

    goDetail(e) {
        wx.navigateTo({ url: '/pages/exercise-detail/exercise-detail?id=' + e.currentTarget.dataset.id })
    },
})

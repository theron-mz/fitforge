const { cloud } = require('../../utils/cloud')
const { store, ownerName } = require('../../utils/store')

Page({
    data: {
        mode: 'detail',
        exercise: null,
        loading: true,
        categories: ['胸', '背', '肩', '腿', '手臂', '核心'],
        levels: ['初级', '中级', '高级'],
        form: { name: '', category: '胸', equipment: '', difficulty: '初级', description: '', tips: '' },
    },

    async onLoad(options) {
        this.setData({ mode: options.mode === 'create' ? 'create' : 'detail' })
        if (this.data.mode === 'detail' && options.id) {
            const res = await store.getExercise(options.id)
            this.setData({ exercise: res.data || null, loading: false })
        } else {
            this.setData({ loading: false })
        }
        if (this.data.mode === 'create') {
            const res = await getApp().ensureSession()
            if (!res || !res.data) {
                wx.showToast({ title: '请先登录', icon: 'none' })
                setTimeout(() => wx.navigateBack(), 500)
            }
        }
    },

    onInput(e) { this.setData({ ['form.' + e.currentTarget.dataset.k]: e.detail.value }) },
    onChip(e) {
        const { k, v } = e.currentTarget.dataset
        this.setData({ ['form.' + k]: v })
    },

    async submit() {
        const f = this.data.form
        if (!f.name.trim() || !f.category) {
            wx.showToast({ title: '请填写动作名称和部位', icon: 'none' })
            return
        }
        const session = (await getApp().ensureSession()).data
        if (!session) return
        wx.showLoading({ title: '提交中' })
        const res = await store.createExercise(Object.assign({}, f, { owner_name: ownerName(session) }))
        wx.hideLoading()
        if (res.error) {
            wx.showToast({ title: '提交失败', icon: 'none' })
            return
        }
        wx.showToast({ title: '已加入动作库', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 600)
    },
})

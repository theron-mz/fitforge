const { cloud } = require('../../utils/cloud')
const { store } = require('../../utils/store')

const DEFAULT = {
    gender: '男', age: '', height: '', weight: '', body_fat: '',
    goal: '增肌', experience: '新手', weekly_days: 3, session_minutes: 45,
    intensity: '中等', injury: '无', injury_detail: '',
}

Page({
    data: {
        form: Object.assign({}, DEFAULT),
        genders: ['男', '女'],
        goals: ['增肌', '减脂', '塑形', '提升力量'],
        experiences: ['新手', '进阶', '高阶'],
        dayOptions: [2, 3, 4, 5, 6],
        minuteOptions: [30, 45, 60, 90],
        intensities: ['低', '中等', '高'],
        injuries: ['无', '有'],
    },

    async onShow() {
        const res = await getApp().ensureSession()
        if (!res || !res.data) {
            wx.showToast({ title: '请先登录', icon: 'none' })
            wx.navigateBack()
            return
        }
        const p = await store.getProfile()
        if (p.data) {
            this.setData({
                form: {
                    gender: p.data.gender || DEFAULT.gender,
                    age: p.data.age != null ? String(p.data.age) : '',
                    height: p.data.height != null ? String(p.data.height) : '',
                    weight: p.data.weight != null ? String(p.data.weight) : '',
                    body_fat: p.data.body_fat != null ? String(p.data.body_fat) : '',
                    goal: p.data.goal || DEFAULT.goal,
                    experience: p.data.experience || DEFAULT.experience,
                    weekly_days: p.data.weekly_days || DEFAULT.weekly_days,
                    session_minutes: p.data.session_minutes || DEFAULT.session_minutes,
                    intensity: p.data.intensity || DEFAULT.intensity,
                    injury: p.data.injury || DEFAULT.injury,
                    injury_detail: p.data.injury_detail || '',
                },
            })
        }
    },

    onInput(e) {
        this.setData({ ['form.' + e.currentTarget.dataset.k]: e.detail.value })
    },
    onChip(e) {
        const { k, v } = e.currentTarget.dataset
        this.setData({ ['form.' + k]: v })
    },

    async save() {
        const f = this.data.form
        if (!f.height || !f.weight) {
            wx.showToast({ title: '请填写身高和体重', icon: 'none' })
            return
        }
        if (f.injury === '有' && !f.injury_detail) {
            wx.showToast({ title: '请填写伤情说明', icon: 'none' })
            return
        }
        wx.showLoading({ title: '保存中' })
        const res = await store.saveProfile(f)
        wx.hideLoading()
        if (res.error) {
            wx.showToast({ title: '保存失败：' + (res.error.message || '请重试'), icon: 'none' })
            return
        }
        wx.showToast({ title: '档案已保存', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 600)
    },
})

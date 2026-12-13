Page({
    data: {
        messages: [
            { id: 1, icon: 'F', title: '欢迎来到铁馆', text: '完善身体数据并生成你的第一份训练计划，开启变强之路。', time: '系统' },
            { id: 2, icon: 'C', title: '打卡提醒', text: '坚持打卡，记录每一次训练。社区里有很多同伴和你一起努力。', time: '系统' },
            { id: 3, icon: 'A', title: '分析说明', text: '体态分析基于客观数据仅供参考，如有疼痛请及时就医。', time: '系统' },
        ],
    },
    goCommunity() { wx.switchTab({ url: '/pages/community/community' }) },
})

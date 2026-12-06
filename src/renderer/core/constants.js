export const RANGE_KEYS = ['browseWidth', 'historyWidth', 'currentHeight', 'compactWidth'];

export const UI_SIZE_KEYS = ['colResizer', 'rowResizer', 'scrollbar', 'scrollbarRadius', 'listPadLeft', 'listPadRight', 'listPadTop', 'listPadBottom', 'cardPadX', 'cardPadY', 'cardGap', 'iconGap', 'colHead', 'skillMenuWidth', 'skillMenuHeight', 'skillDetailWidth', 'skillDetailHeight'];

export const DEFAULT_UI_SIZES = {
  colResizer: 6,
  rowResizer: 6,
  scrollbar: 8,
  scrollbarRadius: 4,
  listPadLeft: 6,
  listPadRight: 2,
  listPadTop: 6,
  listPadBottom: 6,
  cardPadX: 6,
  cardPadY: 8,
  cardGap: 4,
  iconGap: 9,
  colHead: 36,
  skillMenuWidth: 340,
  skillMenuHeight: 320,
  skillDetailWidth: 380,
  skillDetailHeight: 300
};

export const CHAT_STAGES = {
  thinking: { title: '思考中 Thinking', desc: '理解用户需求' },
  tool: { title: '调用工具 Tool Call', desc: '执行工具调用' },
  verify: { title: '检验中 Verification', desc: '核验工具返回结果' },
  delivery: { title: '交付中 Delivery', desc: '整理并输出回复' },
  done: { title: '已完成！', desc: '本轮回复完成' },
  error: { title: '异常 Error', desc: '运行报错，点击详细内容查看报错原文' },
  interrupted: { title: '已中断', desc: '' }
};

export const BUILTIN_POEM_FONTS = [
  ['MaShanZheng', '内置 · 马善政毛笔'],
  ['ZhiMangXing', '内置 · 志莽行书'],
  ['LiuJianMaoCao', '内置 · 刘建毛草'],
  ['LongCang', '内置 · 龙藏体']
];

export const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

export const FAV_MIN_HEIGHT = 30;

export const FAV_MIN_LIST = 60;

export const MD_KEYS = [
  ['Ctrl+1 ~ Ctrl+6', '设置 1~6 级标题（再按一次取消）'],
  ['Ctrl+0', '清除标题，恢复正文'],
  ['Ctrl+B', '加粗 **文字**'],
  ['Ctrl+I', '斜体 *文字*'],
  ['Ctrl+Shift+X', '删除线 ~~文字~~'],
  ['Ctrl+Shift+`', '行内代码 `代码`'],
  ['Ctrl+Shift+K', '代码块'],
  ['Ctrl+K', '链接 [文字](地址)'],
  ['Ctrl+Shift+I', '图片 ![描述](路径)'],
  ['Ctrl+Shift+Q', '引用块'],
  ['Ctrl+L', '无序列表'],
  ['Ctrl+Shift+O', '有序列表'],
  ['Ctrl+Shift+-', '分隔线'],
  ['Ctrl+S', '保存']
];

export const BUILTIN_COMMANDS = [
  ['/clear', '清空上下文，开始全新对话'],
  ['/compact', '压缩上下文，释放对话占用'],
  ['/model', '切换大模型'],
  ['/init', '初始化项目，生成 CLAUDE.md'],
  ['/help', '查看帮助与命令说明'],
  ['/config', '打开设置面板'],
  ['/review', '审查当前代码变更'],
  ['/memory', '查看与编辑记忆文件'],
  ['/agents', '管理子代理'],
  ['/plugin', '管理插件与插件市场'],
  ['/mcp', '管理 MCP 服务器'],
  ['/permissions', '管理工具权限'],
  ['/resume', '恢复之前的会话'],
  ['/export', '导出对话记录'],
  ['/cost', '查看本次会话用量与费用'],
  ['/doctor', '检查安装健康状态'],
  ['/status', '查看账户与版本状态'],
  ['/vim', '切换 vim 输入模式'],
  ['/login', '登录账户'],
  ['/logout', '退出账户'],
  ['/bug', '提交问题报告']
];

export const SUBCOMMANDS = {
  '/plugin': [
    ['marketplace add', '添加插件市场，后接 GitHub 仓库/URL/路径'],
    ['marketplace list', '列出已配置的插件市场'],
    ['marketplace remove', '移除插件市场，后接名称'],
    ['marketplace update', '更新插件市场，可省略名称'],
    ['enable', '启用插件，后接插件名'],
    ['disable', '禁用插件，后接插件名'],
    ['details', '查看插件详情，后接插件名']
  ],
  '/mcp': [
    ['add', '添加 MCP 服务器'],
    ['list', '列出 MCP 服务器'],
    ['remove', '移除 MCP 服务器']
  ]
};

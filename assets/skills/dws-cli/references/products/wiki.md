# 知识库 (wiki) 命令参考

管理钉钉知识库：空间解析/列出/搜索、节点列出/搜索/详情、检索问答、节点创建/复制/移动/删除、成员管理、空间分享范围、动态查询。

**边界**：知识库容器、库内层级、成员与动态用本产品；锁定 adoc 节点后的**正文读写**用 `dws doc`（检索问答所需的 `dws doc read` 见下方工作流）；普通文件与"我的文档"存储用 `dws drive`（本 skill 暂未收录，需要时引导用户查阅 CLI 帮助）。

## 知识库检索问答（推荐工作流）

用户提出事实性问题时（例如"实验室服务器怎么用"、"报销流程是什么"），优先在知识库中检索资料再回答，**不要凭记忆编造**：

```bash
# Step 1: 解析知识库。已知 workspaceId 直接用；只知道名称时全量列出后精确匹配
dws wiki +space-list --type orgWikiSpace --limit 50 --page-all --format json
# 在返回 data.spaces 中按名称精确匹配取唯一 workspaceId（见下方"结果语义"）

# Step 2: 按关键词搜索库内节点（标题+正文全文检索）
dws wiki +node-search --workspace <workspaceId> --query "服务器" --limit 30 --format json
# 在返回 data.nodes 中挑出最相关的 nodeId（优先标题命中、adoc 类型）

# Step 3: 读取节点正文（Markdown），据此回答用户
dws doc read --node <nodeId> --format json
```

回答时注明信息来源（节点名称），检索不到相关内容时明确说明"知识库中未找到"，禁止臆造。

## 命令总览

### 列出知识库
```
Usage:
  dws wiki +space-list [flags]
Example:
  dws wiki +space-list --type orgWikiSpace --limit 50 --page-all
  dws wiki +space-list --type myWikiSpace
Flags:
      --type string         知识库类型: orgWikiSpace(组织) / myWikiSpace(个人) (默认 orgWikiSpace)
      --limit string        每页数量 1-50（默认 20）
      --page-all            自动沿游标取完所有页
      --max-items int       自动翻页最多返回条数（仅与 --page-all 一起使用）
      --page-limit int      自动翻页最多请求页数（默认 20，仅与 --page-all 一起使用）
```

### 搜索知识库
```
Usage:
  dws wiki +space-search [flags]
Example:
  dws wiki +space-search --query "产品"
Flags:
      --query string   搜索关键词（必填）
      --limit string   返回数量 1-20（默认 10）
```

### 知识库详情
```
Usage:
  dws wiki +space-get [flags]
Example:
  dws wiki +space-get --workspace <workspaceId>
Flags:
      --workspace string   知识库 ID 或 URL（必填）
```

### 列出库内节点
```
Usage:
  dws wiki +node-list [flags]
Example:
  dws wiki +node-list --workspace <workspaceId> --page-all
  dws wiki +node-list --workspace <workspaceId> --folder <folderNodeId>
Flags:
      --workspace string    知识库 ID（必填）
      --folder string       父文件夹节点 ID（不传=库根目录）
      --limit int           每页数量 1-50 (默认 50)
      --page-all            自动沿游标取完所有页
      --max-items int       自动翻页最多返回条数（仅与 --page-all 一起使用）
```

### 搜索库内节点
```
Usage:
  dws wiki +node-search [flags]
Example:
  dws wiki +node-search --workspace <workspaceId> --query "报销" --limit 30
Flags:
      --workspace string     知识库 ID（必填）
      --query string         关键词（必填）
      --limit int            每页数量 1-30 (默认 10)
      --extensions strings   扩展名过滤（如 .md,.docx）
      --page-all             需要完整命中集时自动翻页
```

### 节点详情
```
Usage:
  dws wiki +node-get [flags]
Example:
  dws wiki +node-get --node <nodeId>
Flags:
      --node string   节点 ID 或 URL（必填）
```

### 读取节点正文（doc read，检索问答第 3 步）
```
Usage:
  dws doc read [flags]
Example:
  dws doc read --node <nodeId>
  dws doc read --node <nodeId> --version 3
Flags:
      --node string             文档节点 ID 或 URL（必填）
      --content-format string   输出格式: markdown(默认) / jsonml
      --version string          历史版本号（不传=最新）
```

### 新建节点
```
Usage:
  dws wiki +node-create [flags]
Example:
  dws wiki +node-create --workspace <workspaceId> --name "需求评审纪要" --type adoc
  dws wiki +node-create --workspace <workspaceId> --name "资料" --type folder
Flags:
      --workspace string   知识库 ID（必填）
      --name string        节点名称（必填）
      --type string        节点类型: adoc(文档) / axls(表格) / able(AI表格) / appt(演示) / adraw(画板) / amind(脑图) / folder (默认 adoc)
      --folder string      父文件夹节点 ID（不传=库根目录）
```

### 按知识库名称新建文档（便捷入口）
```
Usage:
  dws wiki +wiki-new-doc [flags]
Example:
  dws wiki +wiki-new-doc --space "产品文档库" --title "需求评审纪要"
Flags:
      --space string   知识库名称（必填；内部按名称单次搜索解析，重名时不唯一——权威解析用 +space-list）
      --title string   新建文档的标题（必填）
```

### 复制节点
```
Usage:
  dws wiki +node-copy [flags]
Example:
  dws wiki +node-copy --workspace <workspaceId> --node <nodeId> [--folder <目标folderId>]
Flags:
      --workspace string   源知识库 ID（必填）
      --node string        源节点 ID（必填）
      --folder string      目标父文件夹（不传=本库根目录）
```

### 移动节点
```
Usage:
  dws wiki +move [flags]
Example:
  dws wiki +move --workspace <workspaceId> --node <nodeId> [--folder <目标folderId>]
Flags:
      --workspace string   源知识库 ID（必填）
      --node string        节点 ID（必填）
      --folder string      目标父文件夹（不传=本库根目录）
```

### 删除节点 [危险]
```
Usage:
  dws wiki +node-delete [flags]
Example:
  dws wiki +node-delete --workspace <workspaceId> --node <nodeId> --yes
Flags:
      --workspace string   知识库 ID，用于确认影响范围（必填）
      --node string        节点 ID（必填）
```

### 知识库动态
```
Usage:
  dws wiki +feed-list [flags]
Example:
  dws wiki +feed-list --workspace <workspaceId> --limit 20
  dws wiki +feed-list --workspace <workspaceId> --exclude-file --page-all
Flags:
      --workspace string   知识库 ID 或 URL（必填）
      --limit int          每页数量 1-20 (默认 10)
      --exclude-file       排除普通文件动态
      --page-all           自动沿游标取完所有页
```

### 成员管理
```
Usage:
  dws wiki member list   --workspace <workspaceId> [--filter-role EDITOR] [--limit 30]
  dws wiki member add    --workspace <workspaceId> --users <userId1>,<userId2> --role EDITOR --yes
  dws wiki member update --workspace <workspaceId> --users <userId> --role MANAGER --yes
  dws wiki member remove --workspace <workspaceId> --users <userId> --yes
Flags:
      --workspace string    知识库 ID 或 URL（必填）
      --users strings       用户 userId 列表，1-30 个（add/update/remove 必填）
      --role string         角色: MANAGER / EDITOR / DOWNLOADER / READER（add/update 必填；remove 不传）
      --filter-role string  list 按角色过滤（逗号分隔）
      --limit int           list 返回上限，默认 30，最大 50（服务端无续页游标，不宣称全量）
```

### 空间分享范围 [危险]
```
Usage:
  dws wiki permission set-share-scope [flags]
Example:
  dws wiki permission set-share-scope --workspace <workspaceId> --visibility ORGANIZATION --role READER --yes
  dws wiki permission set-share-scope --workspace <workspaceId> --visibility PRIVATE --yes
Flags:
      --workspace string   知识库 ID（必填）
      --visibility string  PRIVATE / ORGANIZATION / PUBLIC（必填）
      --role string        ORGANIZATION 可选 READER/DOWNLOADER/EDITOR；PUBLIC 仅 READER/DOWNLOADER
```
作用于整个空间及其下未打断继承的节点；PRIVATE 会抹除未打断继承节点的原有档位且不自动恢复。

## 结果语义与易错点

- **零命中判定**：`+space-search`/`+node-search` 只有返回**显式空数组**（如 `documents: []`/`nodes: []`）才是零结果；响应缺失、畸形 wrapper、缺少业务数组一律视为失败，不得报告"没有找到"。
- **分页契约**：`+space-list`/`+node-list`/`+node-search`/`+feed-list` 默认单页；要完整结果必须加 `--page-all`，且只有 `autoPageComplete=true` 才能宣称取完。达到 `--max-items` 是部分结果（`autoPageStopReason=max_items`）。
- **名称解析**：按名称找 workspaceId 时，组织知识库须 `--page-all` 取完后**恰好一个精确同名**才可用；0 条、多条、名称不符、分页未完成都停下来向用户澄清，禁止取第一条。
- **ID 不可互替**：workspaceId、nodeId、folderId、userId 语义不同，名称不能当 ID 用。
- **节点类型路由**：`adoc` 正文用 `dws doc`；`axls` 内容属表格；`able` 记录属 AI表格（见 aitable.md）。`--type amind` 只创建空白脑图文件，不带内容。
- **成员写上限**：`--users` 一次 1-30 个；成员列表服务端最多 50 且无续页游标。
- 正文、历史版本不从 `+feed-list` 推断；锁定 nodeId 后直接 `dws doc read`。

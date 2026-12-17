# UI 說明內容指引

## 本輪盤點

目前主要說明內容集中在排行榜、設定、借用與管理表單。排行榜原本把排名依據直接放在頁面摘要，容易讓主要內容變得冗長；本輪已將完整的四項排行規則移至「排行說明」對話框，頁面只保留「探索社團裡受歡迎的桌遊！」等簡短介紹。

設定與安全提醒、表單欄位錯誤及危險操作確認仍應直接顯示，因為這些內容需要使用者在當下理解或採取行動。管理端的長篇操作規則適合保留在表單附近，必要時再以可展開區塊整理，避免把錯誤或必要條件藏進 Tooltip。

## 顯示方式建議

| 內容 | 建議方式 | 原因 |
| --- | --- | --- |
| 簡短名詞定義 | Tooltip 或旁邊的 Info 按鈕 | 內容短，且不影響主要閱讀流程；必須支援鍵盤與觸控。 |
| 多項規則與完整排行依據 | Modal | 使用者主動查看，適合長內容與行動版捲動。 |
| 欄位驗證、權限不足、操作失敗 | 行內錯誤或 Alert | 需要立即理解，不能只放在暫時通知。 |
| 刪除、註銷等危險操作 | Confirm Dialog | 需要明確確認，不應以 Tooltip 取代。 |
| 一次性成功回饋 | Toast | 不佔頁面高度，也不干擾後續操作。 |

## 全站一致性原則

1. 主要頁面先呈現任務與結果，技術規則、完整定義與補充背景放在按需開啟的介面。
2. 不在一般使用者畫面使用 SQL、Repository、權重、資料投影等實作術語；隱私、權限與必要條件仍要清楚說明。
3. Tooltip 不能只支援 Hover；資訊必須能以鍵盤和觸控裝置取得，且不承載關鍵錯誤或必要操作。
4. Modal 必須有語意標題、可關閉、可捲動，並在關閉後將焦點返回觸發按鈕。
5. 行內說明與錯誤應靠近對應控制項，避免重複相同文字或留下空白占位。

## 社團領域用詞

| 情境 | 使用者可見用詞 |
| --- | --- |
| 網站身分與登入資料 | 使用者、帳號、使用者管理 |
| 社團身分及申請 | 社員、非社員、社員資格、社員資格管理、社員資格狀態、入社、入社申請 |
| 桌遊探索與管理 | 桌遊、社團桌遊、桌遊清單、桌遊庫存 |
| 桌遊借還與歷史 | 借用、借出、歸還、借用紀錄 |
| 活動排程與出席 | 活動、活動範本、系列活動、簽到 |

依操作上下文區分帳號、社員身分及資格。套用在導覽、標題、標籤、錯誤回應、無障礙名稱、通知、Email、SEO 與匯出欄位。使用者或社團自行撰寫的內容，以及資料表、路由與識別碼，依各自的內容及技術契約維護。

### 手機流程檢查

- 窄版管理清單優先讓搜尋欄位與可見提交按鈕同列。篩選仍用既有的可展開控制，套用與清除保留所屬查詢欄位。測試觸控提交與重置，並在篩選打開、已有當頁選取時來回跨過斷點。 [PatternFly Toolbar](https://www.patternfly.org/components/toolbar/) · [Shopify Index table](https://shopify.dev/docs/api/app-home/latest/patterns/compositions/index-table)
- Dialog 高度包含標頭、內容及必要的動作區，內容依剩餘空間捲動。短高度實測時確認最後的控制項可取得，使用鍵盤順序操作取消與確認。主要觸控動作以約 44 CSS px 為目標，小型控制仍要檢查實際目標範圍及間距。 [WAI Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [WCAG 2.2 Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- 先用手機走完一次實際任務。可在一張表單決定的欄位，隨同一次儲存送出。明確分辨必填值和選填值。
- 儲存失敗保留原輸入。放棄已輸入資料或執行高風險操作時，依影響給予確認。
- 整列具單一明確操作時，讓整列可觸及並保留鍵盤焦點。頁內待辦直接抵達待處理項目。
- 以實際觸控、鍵盤、錯誤狀態和短高度畫面確認可理解性及主操作位置。 [Primer 手機無障礙檢查](https://primer.style/accessibility/tools-and-resources/checklists/mobile-checklist/) · [GOV.UK 驗證錯誤恢復](https://design-system.service.gov.uk/patterns/validation/)

### 載入、更新與首按

- 初次進入保留可立即顯示的標題、導覽與版面結構。Skeleton 只對應正在等待的區域，尺寸跟隨實際內容。局部提交或切換以就近回饋維持其他操作可用。 [Primer Loading](https://primer.style/product/ui-patterns/loading/) · [Next.js Loading](https://nextjs.org/docs/app/api-reference/file-conventions/loading)
- 保留可安全使用的既有畫面與輸入。搜尋、篩選或月份切換時，讓目前作用中的條件和資料保持一致。失敗要有可理解的回復途徑，延遲回應不能覆寫較新的結果。
- 連結、一般搜尋與揭露優先使用原生行為。必須等待前端接管的安全操作要有明確狀態。重要修改用限速、延後或停用腳本、快速切換、鍵盤操作及錯誤重試驗證。 [Next.js useLinkStatus](https://nextjs.org/docs/app/api-reference/functions/use-link-status) · [web.dev Layout Shift](https://web.dev/articles/optimize-cls)

### 麵包屑與跨頁返回

- 麵包屑顯示目前頁面在網站架構中的位置。父層名稱、連結目的地與頁面功能必須一致。使用具名導覽區域和清單，末層標示為目前頁面，分隔符號略過朗讀。 [WAI Breadcrumb Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/) · [GOV.UK Breadcrumbs](https://design-system.service.gov.uk/components/breadcrumbs/)
- 回到另一個來源有實際價值時，使用能說明目的地的返回連結，保留篩選、頁碼與選取日期。父層與來源是同一個管理清單時，可用該父層連結保留清單狀態。透過既有的返回路徑白名單驗證來源。 [GOV.UK Back link](https://design-system.service.gov.uk/components/back-link/)
- 資源總覽可顯示少量關聯資料，將完整檢視和異動交給既有領域管理流程。目的地以穩定的資源 ID 限定範圍，顯示目前篩選及返回入口，無效 ID 不應擴大成全站資料。關聯來源要保留清單上下文，目的地仍使用自己的伺服器權限與狀態規則。 [Salesforce Related Lists](https://help.salesforce.com/s/articleView?id=platform.customizing_related_lists.htm&language=en_US&type=5)
- 同一上層清單只留一個階層入口。管理端的使用者、公告、桌遊和活動清單可由同模組麵包屑帶回原條件；從活動月曆進入時，「活動管理」仍到一般清單，並提供回到指定日期的「返回行事曆」。一般公開桌遊目錄的預設排序、第一頁及預設筆數沒有獨立返回任務。 [GOV.UK Back link](https://design-system.service.gov.uk/components/back-link/)
- 公開桌遊詳情的「桌遊」一律導向目錄。具實際差異的搜尋、分頁與排序，或借用及評論來源，才顯示具名返回。跨 Domain 導覽沿用既有資源連結；表單的取消及儲存返回由表單流程負責。 [Baymard E-Commerce Breadcrumbs](https://baymard.com/research-articles/ecommerce-breadcrumbs)
- 瀏覽器上一頁與下一頁保留原生歷史和捲動。明確的返回連結在重整與新分頁仍可重建 URL 查詢；長清單的像素捲動位置由原生歷史負責。返回目標依流程限定站內路徑，拒絕不明確的重複純量和異常編碼，進入目的地仍須通過自身的授權。 [Next.js Linking and Navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating) · [OWASP Unvalidated Redirects](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)

## 後續優先級

- 高：檢查公開頁面是否把隱私、權限或資料範圍寫成技術術語。
- 中：整理管理表單中重複的長篇說明，保留必要條件並將背景資訊改為可展開內容。
- 低：統一 Tooltip、Popover 與 Modal 的按鈕命名、焦點行為與間距 token。

## 頁面模式與元件選擇

### 視覺相容性與回歸驗收

- 全站審查先列出使用者指定或實際重現的問題。既有頁面與 Domain 的外觀及操作契約作為預設基準。重大視覺、資訊架構或手機版型變更須有明確需求與可重現的問題依據。
- 共用元件內部重構先維持既有預設尺寸、表面、位置、焦點和行為。先查直接及間接使用處，再以呼叫端的局部配置處理特定問題。相同元件可以依不同任務保留合理差異。
- 實施視覺修正時，以同資料、角色、瀏覽器、viewport、縮放、主題與操作狀態保留基準。用既有 Playwright 和整合報告留前後截圖，抽驗受影響的頁面、領域地標與主要任務。沒有可比條件時，把不同版本的畫面標記為參照。像素及幾何差提供定位，驗收結論須以實際畫面和操作支持。 [Playwright 視覺比較](https://playwright.dev/docs/test-snapshots)
- 公開桌遊詳情沿用 4:3 的照片或缺圖示意區，窄版在資訊之前，桌面與資訊併排。圖檔載入失敗仍沿用原替代圖尺寸。進行共用元件修改時，比對有圖及無圖兩種資料。

### 視覺基礎與尺寸責任

以設定頁的欄位密度、表面與標題層級為站內基準。預設表面用 `--surface-default` 與細邊框區隔同一任務的內容。文字依主文、次要資訊、輔助資訊使用 `--text-*`。品牌色用於主操作、可點選元素與焦點，領域狀態用 `--status-*`。圓角沿用既有控制項與卡片層級，陰影主要用於浮層及需要表面區隔的內容。

| 責任層 | 實作規則 |
| --- | --- |
| 色彩、尺寸與動態 | `src/styles/globals.css` 提供深淺色語意 token。一般 Button、Input、Select 共用 `--control-min-height`（40 CSS px）。這是最小高度，內容可繼續增高。 |
| 基礎元件 | Button 與 ButtonLink 管理尺寸、圖示、狀態與語意。Input、Select、Textarea 管理欄位外觀，Field 管理標籤、輔助文字和錯誤。Badge、UserAvatar、Card、DetailField 各自管理內部內容與呈現。 |
| 排列與響應式 | 呼叫端的 Grid 或 Flex 決定伸縮、對齊、列間距與內容寬度。文字與輸入所在軌道需要收縮時用 `minmax(0, 1fr)`。窄版 `AdminToolbar` 在範圍內把一般控制提高到 44 CSS px。緊湊動作保留自己的尺寸。 |
| 共用互動 | 查詢控制管理 GET 參數、焦點與分頁。一般篩選及排序沿用 AnchoredPopover，複雜表單與危險操作沿用 Modal 或 ConfirmDialog。Loading、EmptyState、QueryEmptyState、FormFeedback 各自表達等待、無資料、無相符結果和可恢復錯誤。 |
| Domain | 專屬欄位、權限、版本、查詢條件、回應訊息與異動留在領域元件及服務。 |

使用內容與容器寬度決定排列。表格需要跨列比較時維持語意表格，既有窄版獨立卡片用於逐筆操作。兩者共用資料與選取狀態。卡片的勾選放在原操作區，有可見文字、原生勾選狀態與選中表面，頭像、圖片及識別資訊留在原位。 [Atlassian Layout Primitives](https://atlassian.design/foundations/spacing/primitives) · [Carbon Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview) · [Carbon Text input](https://www.carbondesignsystem.com/building-blocks/core/components/text-input/guidelines) · [Every Layout Switcher](https://every-layout.dev/layouts/switcher/) · [Shopify ResourceList](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/resource-list)

主要內容的 `main` 由網站或管理 Shell 提供。內層設定、詳情、列表使用一般容器或有名稱的分區，避免螢幕閱讀器遇到巢狀的主要內容地標。 [W3C Landmarks](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/)

| 使用者任務 | 現有組件與規則 |
| --- | --- |
| 找出、比較及操作多筆資源 | 採用 HeadingSection、適用的查詢控制及 PaginatedCollection。桌面表格用 Table，窄版可使用同一筆資料的清單。在需要二維比較時讓表格局部捲動，為捲動區與表格提供具體名稱。 |
| 查看單筆身分或業務紀錄 | 使用具語意的頁標、狀態、摘要清單與關聯入口。先呈現需要採取行動的資訊，歷史分頁獨立。 |
| 建立、編輯、處理狀態 | 小型操作用 Modal，長表單或需要網址的流程使用獨立頁。欄位沿用 Field、Input、Select，操作沿用 Button 和 ButtonLink，確認使用 ConfirmDialog。 |
| 多筆同一操作 | 使用 useCurrentPageSelection 及獨立的批次操作。明示「本頁」，查詢範圍切換時清除勾選。伺服器重新驗證每筆的資格、權限與版本。 |
| 匯出資源 | 在頁首的資源操作使用 AdminExportMenu。匯出 Dialog 自己選擇範圍、條件與格式，沿用各業務既有服務及固定欄位。 |
| 設定及總覽 | 設定依責任及儲存情境分組。總覽先呈現待辦與近期事項，欄位、分頁和批次控制依需求使用。 |
| 日曆及簽到 | 沿用既有日曆或簽到組成方式。公開與管理分開取得已授權的資料，沿用同一種狀態和控制項語意。 |

- 樣式優先使用全域語意變數。表面用 `--surface-*`，文字用 `--text-*`，主操作用 `--interactive-primary`，業務狀態用 `--status-*`。改動色彩、焦點或尺寸時，一併檢查淺色、深色、觸控、縮放與減少動態。依欄位及內容可用寬度決定響應式門檻。
- 查詢用 URL 表達可分享且適合寫入歷史的條件。搜尋、篩選、排序與每頁筆數變更回到該列表第一頁。保留其他頁面區塊、必要業務範圍及多值條件。伺服器驗證排序及篩選，分頁使用穩定且唯一的排序，依精確筆數顯示頁數。
- 共用分頁以可直接開啟的頁碼連結、目前頁、上一頁及下一頁為主。五頁以內列出頁碼，六頁以上精簡為首末頁與目前位置，另提供原生展開的跳頁表單。每頁筆數只有在能改變結果配置時顯示。使用 GET 保留套用的查詢，停用 JavaScript 時仍可換頁、跳頁及提交每頁筆數。失效頁碼使用相同查詢的精確筆數回到最後有效頁。無匹配資料保留清除條件入口，實際請求錯誤保留錯誤及重試。 [GOV.UK Pagination](https://design-system.service.gov.uk/components/pagination/) · [PatternFly Pagination](https://www.patternfly.org/components/pagination/design-guidelines/)
- 同頁有多份獨立紀錄時，分頁導覽名稱應包含各自的紀錄用途。沒有可操作的頁碼或每頁筆數控制時，省略分頁導覽區域。
- 資源詳情先呈現身分與當前狀態。可在同一分區編輯的鍵值使用 `DetailField`，讓標籤和值保持接近。分隔線保留給需要區辨的區段或多筆紀錄。使用者詳情直接顯示一、兩筆的歷史，較長紀錄保留展開控制及獨立分頁。社員紀錄依加入時間由新至舊、幹部紀錄依建立時間由新至舊，服務再用 ID 穩定分頁。 [SAP Fiori Object Page](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page) · [GOV.UK Summary List](https://design-system.service.gov.uk/components/summary-list/)
- 管理詳情沿用 `HeadingSection`、固定上層的麵包屑與既有情境返回。用等距欄位和留白安排閱讀順序。使用者詳情沿用各領域的頭像、資格狀態、帳號與個資編輯，借用件數以一般數字呈現，歷史紀錄接在主要內容之後。 [NN/g 一致性與標準](https://www.nngroup.com/articles/consistency-and-standards/) · [GOV.UK 沿用既有設計模式](https://www.gov.uk/service-manual/design/using-adapting-and-creating-patterns)
- 一般管理資源頁的標頭、麵包屑與主要內容沿用 `HeadingSection` 和 `adminPageGutter` 的對齊。需要限制表單或文字的行寬時，從相同左緣限制內容本身。設定與總覽保留其既有的頁面容器。 [Primer Layout](https://primer.style/product/getting-started/foundations/layout/)
- 保留能清楚辨識單筆資料的既有窄版卡片。當本頁支援批次操作，讓結果筆數與選取切換共用一列。有勾選資料才呈現領域批次操作，避免為單一按鈕額外保留一整列。 [PatternFly 工具列](https://www.patternfly.org/components/toolbar/design-guidelines/) · [Carbon 批次操作](https://github.com/carbon-design-system/carbon-website/blob/main/src/pages/components/data-table/usage.mdx)
- 桌面可用欄標排序的清單，在窄版仍應有可操作的排序入口。採 `AdminMobileSort` 時用現行伺服器欄位及方向，提交回第一頁並保留搜尋、篩選及每頁筆數。依頁面需要維持批次模式及原生 GET 能力。 [PatternFly 表格範例](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/examples/Table.md)
- 伺服器的排序連結具備鍵盤焦點，`aria-sort` 只放在作用中的欄標。保留原生 Table 結構。
- 新增共用組件前，核對 UI 原件、共用控制和相近頁面。只有具相同責任與操作語意才共用。領域權限、日期規則、敏感欄位及流程仍由各業務管理。
- 麵包屑優先指向固定上層。管理日曆返回月份及日期、管理清單返回條件等，使用具名情境返回或在完成、取消表單時保留安全的來源。
- 以個人設定與網站設定的表面、標題、操作位置及欄位密度為站內參考。同一任務使用一個表面及有意義的分組，避免在已有表面的資料列再包裝卡片。相關欄位跟著內容寬度排列。詳情頁沿用已存在的 `Card` 與 `DetailField`，設定分區的導覽及儲存責任留在設定領域。列表的搜尋、狀態篩選與獨立匯出保有各自職責，本頁選取後才呈現適用的批次操作。 [Carbon Data table](https://carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) · [Shopify Polaris Table](https://shopify.dev/docs/api/app-home/latest/web-components/layout-and-structure/table)

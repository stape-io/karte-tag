# KARTE タグ（Google タグ マネージャー サーバーサイド）

> 🇺🇸 [English version here](README.md)

**KARTE タグ**（Google タグ マネージャー サーバーサイド）は、GTM サーバーコンテナから [KARTE API v2 の `Send event to KARTE` エンドポイント](https://developers.karte.io/reference/post_v2-track-event-write)（`POST /v2/track/event/write`）経由で [KARTE](https://karte.io/) にイベントを送信するタグです。送信したイベントは、KARTE でのユーザー解析（ユーザーストーリー、セグメント、レポートなど）に利用できます。

> **注意:** KARTE API 経由で送信したイベントは、ポップアップ、メール、アプリプッシュ通知などのアクションの配信トリガーとしては利用できません。これらのイベントを施策に活用する場合は、イベントの発生を条件とするセグメントを作成し、API 経由ではないイベントをトリガーとした接客サービスでそのセグメントを対象に配信してください。[詳細はこちら](https://plaidev.gitbook.io/support-karte/guide/taguibento/serversideapi/5yhrtcm0ik8hyfqcje6rph)

## 機能

- **サーバー間イベント送信**: GTM サーバーコンテナから KARTE API v2 へ直接イベントを送信します。
- **GA4 イベント名の変換**: GA4 のイベント名を KARTE の定義済みイベントに変換します（例：`purchase` → `buy`、`sign_up` → `signup`）。
- **自動データマッピング**: GA4 のイベントデータから `items`、`revenue`、`tax`、`shipping`、カート情報を KARTE の標準イベントスキーマに、`identify` イベントではユーザー情報（`email`、`phone`、氏名）を自動的にマッピングします。
- **ユーザーの識別**: イベントのキーとして `user_id` または `visitor_id` を送信します。KARTE の計測タグのビジターID（`krt.vis` Cookie）があればそれを再利用し、サーバーサイドで発行するファーストパーティ Cookie `stape_karte_vid` により、リクエストをまたいでビジターIDを維持できます。
- **リージョン固定プラン対応**: リージョン固定プランのプロジェクト向けに `api-jp.karte.io` へ送信できます。
- **コンセントモード対応**: データ送信前に `analytics_storage` や `ad_storage` の同意を必須にできます。
- **楽観的シナリオ**: 有効にすると、API レスポンスを待たずに即座に `gtmOnSuccess()` を呼び出します。

## 前提条件

- **API v2** を含む KARTE のご契約。
- `track.event.write` の Scope を付与したアクセストークンを持つ KARTE の**アプリ**（KARTE 管理画面で作成します）。詳細は「[API v2 を利用する前に](https://developers.karte.io/reference/api-v2-overview)」をご確認ください。

## インストール

1. **テンプレートのダウンロード**：
   - 本リポジトリから `template.tpl` ファイルをダウンロードします。
2. **GTM サーバーコンテナへのインポート**：
   - GTM サーバーコンテナで、**テンプレート**セクションに移動します。
   - **タグテンプレート**セクションの**新規**をクリックします。
   - 右上の**縦三点リーダーメニュー**をクリックし、**インポート**を選択します。
   - ダウンロードした `template.tpl` ファイルを選択し、**保存**をクリックします。
3. **新しいタグの作成**：
   - **タグ**に移動し、**新規**をクリックします。
   - インポートした **KARTE Tag / KARTEタグ by Stape** テンプレートを選択します。

## タグの設定

### 基本設定

| パラメータ | 説明 |
| :--- | :--- |
| **アクセストークン** | KARTE アプリ（API v2）のアクセストークンです。アプリには `track.event.write` の Scope が必要です。 |
| **API エンドポイント** | `https://api.karte.io`（デフォルト）、またはリージョン固定プランのプロジェクト向けの `https://api-jp.karte.io`。 |
| **イベント名の設定方法** | `クライアントから継承`、`定義済みイベント`、`カスタム` のいずれか。「[イベント名](#イベント名)」をご参照ください。 |
| **楽観的シナリオを使用する** | 有効にすると、API レスポンスを待たずに即座に `gtmOnSuccess()` を呼び出します。 |

### ユーザーの識別（keys）

KARTE API では、イベントごとに `user_id` または `visitor_id` の**どちらか一方**のキーが必須です。両方を同時に送信することはできません。

| パラメータ | 説明 |
| :--- | :--- |
| **ユーザーの識別に使用するキー** | `ユーザーIDがあればユーザーID、なければビジターID`（デフォルト）、`ユーザーIDのみ`、`ビジターIDのみ` のいずれか。 |
| **ユーザー識別子を自動マッピングする** | 有効にすると、**ユーザーID** を `eventData.user_id` から、**ビジターID** を `krt.vis` Cookie（KARTE の計測タグが発行）、`stape_karte_vid` Cookie、`eventData.client_id`（GA4 のクライアントID）、新たに生成した ID（ビジターID Cookie が有効な場合のみ）の優先順位でマッピングします。 |
| **ユーザーID** | 自動マッピングしたユーザーIDよりも優先されます。UUID のように第三者から推測困難な値を使用してください。氏名やメールアドレスなどの個人情報は使用しないでください。最大長は 512 バイトです。一致する `user_id` を持つユーザーが存在しない場合、KARTE で新しくユーザーが作成されます。 |
| **ビジターID** | 自動マッピングしたビジターIDよりも優先されます。 |
| **ビジターIDを stape_karte_vid Cookie に保存する** | 有効にすると（デフォルト）、解決したビジターIDをサーバーコンテナが発行するファーストパーティ Cookie `stape_karte_vid` に保存します。 |

#### Cookie 設定

| パラメータ | 説明 |
| :--- | :--- |
| **Cookie ドメイン** | `auto`（デフォルト）の場合、`eventData.page_location` または `Referer` ヘッダーのトップレベルドメインに Cookie を設定します。 |
| **Cookie SameSite** | `None`、`Lax`（デフォルト）、`Strict` のいずれか。 |
| **Cookie HttpOnly** | `true` の場合、クライアントサイドの JavaScript から Cookie にアクセスできなくなります。 |
| **Cookie の有効期限** | Cookie の有効期間（日）。デフォルトは `365` です。 |

> **ビジターとユーザーの紐付け:** ログインや会員登録の直後に匿名のビジターをユーザーに紐付けるには、**ユーザーの識別に使用するキー**を `ビジターIDのみ` に設定した `identify` イベントを送信してください。ビジターIDをキーとし、ユーザーIDをイベントの値に含めて送信します。

> **KARTE の計測タグとの関係:** KARTE の計測タグ（JS SDK）は、ビジターIDをファーストパーティ Cookie `krt.vis`（15 文字のランダムな ID。トップレベルドメインに 2 年間保存）に保存します。この Cookie がサーバーコンテナに送信される場合（タギングサーバーが同じサイトのサブドメイン上にある必要があります）、本タグはその値を `visitor_id` として送信するため、サーバーサイドのイベントがブラウザのイベントと同じビジターに紐付きます。本タグは `krt.vis` を読み取るだけで、書き込むことはありません。
>
> 値は KARTE の計測タグが KARTE に送信するのと同じ形式（例：`NJi_c5PbtPjlEVV`）でそのまま送信されます。KARTE ではこのビジターは `vis-NJi_c5PbtPjlEVV` と表示されます。`vis-` 付きの形式が必要な場合は、**ビジターID**フィールドを手動で設定してください。

### ユーザー情報（identify イベント）

イベント名が `identify` の場合のみ適用されます。`user_id` が含まれないと KARTE は `identify` のフィールドを保存しないため、`identify` イベントの値には常に `user_id` が追加されます。

KARTE は `identify` の値を個人情報（紐付けテーブル / ユーザーデータ管理機能）として保存します。メールや SMS の配信などに利用されるため、値は**ハッシュ化せずにそのまま**送信されます。

| パラメータ | 説明 |
| :--- | :--- |
| **ユーザー情報を自動マッピングする** | 有効にすると、`eventData.user_data`（GA4 スキーマ：`email_address`、`phone_number`、`address.first_name`、`address.last_name`）、またはイベントデータの `email`、`phone_number`、`first_name`、`last_name` パラメータから `email`、`phone`、`first_name`、`last_name` をマッピングします。 |
| **ユーザー情報** | `email`、`subscription`、`phone`、`phone_subscribe`、`first_name`、`last_name`、`address` を手動で設定します。`subscription` と `phone_subscribe` の値 `true`・`false` は真偽値に変換されます。 |

### イベントの値（values）

| パラメータ | 説明 |
| :--- | :--- |
| **イベントの値を自動マッピングする** | 有効にすると、KARTE の標準イベントスキーマに従って、GA4 のイベントデータから次の値をマッピングします。 |
| **イベントの値** | イベントの `values` に追加する任意のフィールドです。自動マッピングした値よりも優先されます。 |

自動マッピングする値：

| イベント | KARTE のフィールド | 取得元 |
| :--- | :--- | :--- |
| すべてのイベント | `items` | `eventData.items`（または `eventData.ecommerce.items`）：`item_id`、`item_name` → `name`、`price`、`quantity`、`item_category` → `l_category_name`、`item_category2` → `s_category_name`、`item_brand` → `brand_name` |
| `buy` | `transaction_id` | `eventData.transaction_id` |
| `buy` | `revenue` | `eventData.value`、または items の `price × quantity` の合計 |
| `buy` | `tax`、`shipping` | `eventData.tax`、`eventData.shipping` |
| `cart` | `price` | `eventData.value`、または items の `price × quantity` の合計 |
| `cart` | `quantity` | items の数量の合計 |
| `cart` | `status` | カート内に商品がある場合は `true`、`items` が空の場合は `false` |

**イベントの値**で設定した `revenue`・`tax`・`shipping`・`price`・`quantity` の文字列の値は数値に、`subscription`・`phone_subscribe`・`status` の `true`・`false` は真偽値に変換されます。同じフィールドにはイベント間で同じデータ型の値を送信してください。

フィールド名には、日本語などのマルチバイト文字、`.`、`$` を含めないでください。また、[KARTE で予約されたフィールド名](https://plaidev.gitbook.io/support-karte/guide/taguibento/overview/44vkfbjo7jdrndv9yofbfb)（例：`type`、`count`、`date`、`keys`、`session`）は使用できません。

### 詳細設定

#### タグ実行の同意設定

| パラメータ | 説明 |
| :--- | :--- |
| **タグ実行の同意** | `常にデータを送信する`（デフォルト）または `選択した種類の同意がある場合のみデータを送信する`。 |
| **必要な同意の種類** | `選択した種類の同意がある場合のみデータを送信する` を選択すると表示されます。付与されている必要がある同意の種類（`analytics_storage`、`ad_storage`）のテーブルです。リストした**すべて**の同意の種類（Google コンセントモードまたは Stape の Data Tag パラメータ）が付与されている場合のみデータを送信し、それ以外の場合はタグの実行を中止します。 |

## イベント名

| 設定方法 | 動作 |
| :--- | :--- |
| **クライアントから継承**（デフォルト） | GA4 のイベント名を変換します：`purchase` → `buy`、`sign_up` → `signup`、`generate_lead` → `contact`、`login` → `login`、`view_item` → `view_item`。それ以外のイベント名は小文字に変換し、`a-z`・`0-9`・`_` 以外の文字を `_` に置き換え、先頭のアンダースコアを取り除いて送信します。 |
| **定義済みイベント** | API から送信できる KARTE の定義済みイベント：`buy`、`identify`、`attribute`、`signup`、`contact`、`cart`、`form`、`link`、`login`、`view_item`。 |
| **カスタム** | 下記の要件を満たす任意のイベント名。 |

イベント名の要件（送信前にタグで検証します）：

- 半角英字（小文字）（`a-z`）、半角数字（`0-9`）、アンダースコア（`_`）のみ使用できます。
- `_` で始まるイベント名は KARTE で予約されているため使用できません。
- KARTE API が受け付けない次のイベント名は使用できません：`page`、`req`、`enter_group`、`leave_group`、`view`、`group`、`message_send`、`date`、`message_open`、`message_click`、`message_clicked`、`message_close`。

> `view` は KARTE API から送信できないため、GA4 の `page_view` は `page_view`（カスタムイベント）として送信されます。また、KARTE の `cart` イベントは追加した 1 商品ではなくカート全体の状態を表すため、GA4 の `add_to_cart` は `cart` に変換されません。

## 制限

- `/v2/track/event/write` のリクエスト回数の上限は、Free プランで **200 回/分**、Growth プランで **1,000 回/分**です。上限を超えると `422 Limit Exceeded` が返されます。詳細は「[API のリクエスト回数制限](https://developers.karte.io/reference/api-v2-limitation)」をご確認ください。

## 参考資料

- [API v2 概要](https://developers.karte.io/reference/api-v2-overview)
- [Send event to KARTE](https://developers.karte.io/reference/post_v2-track-event-write)
- [Request（リクエスト URL とヘッダー）](https://developers.karte.io/reference/request-url-v2)
- [イベントで使用できないイベント名、フィールド名、フィールド値](https://plaidev.gitbook.io/support-karte/guide/taguibento/overview/44vkfbjo7jdrndv9yofbfb)
- [主要なイベント](https://plaidev.gitbook.io/support-karte/guide/karte-ji-chu-zhi-shi-shi-yang/aboutevent/67lppl36ssbfztyojuzaqz)

## オープンソース

**KARTE タグ（GTM サーバーサイド）**は、[Stape チーム](https://stape.io/)によって Apache 2.0 ライセンスのもとで開発・保守されています。

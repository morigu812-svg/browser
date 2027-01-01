# Browser

[LINK BASE](https://github.com/morigu812-svg/My-Links) のブラウジング機能を静的サイト向けに切り出したアプリです。ログインなしでホーム画面が開きます。公開ページと CSS の取得には LINK BASE の既存 Google Apps Script（GAS）を利用します。管理者画面やセッションは使いません。

## Render での公開

| 項目 | 設定 |
| --- | --- |
| 種類 | Static Site |
| リポジトリ | `morigu812-svg/browser` |
| ブランチ | `main` |
| Root Directory | 空欄 |
| Build Command | `echo "Static site ready"` |
| Publish Directory | `.` |
| 公開 URL | [https://kazubrowser.onrender.com/](https://kazubrowser.onrender.com/) |

ビルドやサーバーの起動、環境変数の登録は不要です。ルートの `index.html` と同階層の JavaScript、CSS、アイコン、`assets` をそのまま配信します。動作確認には Web サイトの URL を開いてください。

**GAS と通信するのは `https://kazubrowser.onrender.com` のみです。** [My-Links の Code.gs](https://github.com/morigu812-svg/My-Links/blob/main/Code.gs) にある `browserPublicBridge_` と、このリポジトリの `gas-reader.js` の両方で送信元を確認します。GitHub Pages、別ドメイン、ローカルの静的配信では GAS に接続しません。その場合、ブラウザでの取得を許可したページと手元のファイルは直接表示でき、検索やクイックリンクは元のサイトで開きます。

## 使い方

- アドレス欄に URL または検索語を入力します。初期の検索先は Yahoo! JAPAN です。
- 画面幅が 701px 以上では、左上の「⌄」でタブ検索、右上のパズル形のボタンで表示方法の変更、JavaScript の切り替え、ファイル選択ができます。閲覧中の「‹ ›」から HTML 表示やページ内検索を開けます。サイトごとの JavaScript 設定は「⋮」にあります。
- タブの右クリックで固定や複製、ドラッグで並べ替えができます。新しいタブでは右下の「ブラウザをカスタマイズ」からテーマの色、明暗、背景、ショートカットの表示を変更できます。左上のタブ検索には最近閉じたタブも表示されます。追加したショートカットは再読み込みまで有効です。
- 画面幅が 700px 以下では下部のアドレス欄から検索します。「…」→「すべてのタブ」またはバーを上にスワイプすると、プレビューを一覧表示できます。左右にスワイプすると、通常とプライベートを分けたままタブを切り替えます。
- スマホの「…」→「ブラウザ設定」から、ホームへの移動、ファイル選択、サイトごとの JavaScript 設定などができます。スタートページの「編集」ではお気に入り、リーディングリスト、背景画像の表示を選べます。ページ操作はアドレス欄の左端から開きます。
- PC の「×」やスマホの「ブラウザ設定」→「タブを残して閉じる」で閉じても、同じページで「ブラウザを開く」を押せばタブに戻れます。ページ自体を再読み込みするとタブやブックマークは消えます。残したいブックマークは JSON に書き出してください。
- HTML、Markdown、JSON、コード、Safari の Web アーカイブは端末内で読み込めます。JavaScript の実行設定と一部の動画履歴はこのサイトのブラウザ内に保存します。

## 取得の仕組みと制限

- 専用の通信窓口が受け付けるのは公開 HTTPS ページと CSS だけです。URL と検索語は GAS に送信されます。ログイン情報、認証コード、個人情報は入力しないでください。ログインや決済には元のサイトを使ってください。
- ブラウザからのリクエストは取得先に Cookie や認証情報を転送しません。画像、スクリプト、動画は外部サイトにも接続します。JavaScript は隔離したフレームで実行します。
- GAS の取得枠は LINK BASE と共有します。静的版全体で、1 分あたり HTML 12 件、CSS 48 件までの共通枠を使います。ほかの利用状況によってはそれより早く上限に達します。
- 外部サイト側のアクセス制限、ログイン、配信地域などにより表示できないことがあります。動画の取得や再生には YouTube や SiaTube などの応答が必要です。

## 既存の Node.js 版

`npm start` はローカル検証などで使う従来のサーバー版です。Node.js 22 以上で起動し、[http://localhost:3000](http://localhost:3000) を開きます。この場合だけ同一サイトの `/api/read` が有効になります。静的版はこの API を呼びません。

## テスト

`npm test` で取得処理と動画の URL 解析を検証します。画面テストは次の手順で実行します。外部サイトと動画の応答にはテストデータを使います。

```sh
npm install
npx playwright install chromium
npm run test:browser
```

コード表示と Markdown のライセンスは [assets/formats/LICENSE.txt](assets/formats/LICENSE.txt)、動画クライアントのライセンスは [browser-mp4-client.js](browser-mp4-client.js) 冒頭にあります。

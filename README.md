# RailWorld Mac v0.2

非公式 TrainsWorld Mac 試作版。上流: https://github.com/circularsquare/trainsworld (AGPL-3.0)。

## DMGのダウンロード
1. [Actions](https://github.com/tofuru382/trainsworld/actions) で Build macOS DMG を開く。
2. Run workflow を選ぶ（初回は push でも起動）。
3. 成功した実行の Artifacts から RailWorldMac-arm64 (Apple Silicon) または RailWorldMac-x64 (Intel) をダウンロード。
4. ZIPを解凍し、DMG内のアプリをApplicationsに移す。ゲームの読み込み画面から既存の .save を選択。

## 仕様
Electron、公式Rust/WASMエンジン、共用線重ね描画と解像度軽量化、需要ワーカー設定、HTTPキャッシュ。全国規模の性能とMac実機動作は未検証。ネイティブ計算化は未実装。都市データと地図はネット接続が必要。Apple公証未取得、アドホック署名のみ。

ビルドは上流の指定refを取得し、対応ソースと変更パッチを成果物に含める。上流とラッパーはAGPL-3.0、データ等は別ライセンス。個人のセーブはアップロードしない。Actionsの利用枠・実行可否はアカウント設定に依存する。

## 全国版モード
パフォーマンス → 全国版・操作優先を選び、ゲームを保存して再起動。路線一覧を60行ずつ描画し、一覧の詳細混雑問い合わせを省略。列車アイコン、地形陰影などを初期状態で非表示（ゲーム内設定で戻せるが、再起動時は全国向け初期値に戻る）。需要計算は通常のまま。都市内需要のみモードは都市間需要を省略し、粗い需要計算と1ワーカーを使用するため結果が変わる。日本限定モードではない。診断ログはローカルのみ、5秒ごとの描画フレーム・長いタスクと遅い入力を記録。セーブ互換性のためデータフォーマットは変更しない。Mac実機と全国性能は未検証。

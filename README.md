# RailWorld Mac v0.1

非公式 TrainsWorld Mac 試作版。上流: https://github.com/circularsquare/trainsworld (AGPL-3.0)。

## DMGのダウンロード
1. [Actions](https://github.com/tofuru382/trainsworld/actions) で Build macOS DMG を開く。
2. Run workflow を選ぶ（初回は push でも起動）。
3. 成功した実行の Artifacts から RailWorldMac-arm64 (Apple Silicon) または RailWorldMac-x64 (Intel) をダウンロード。
4. ZIPを解凍し、DMG内のアプリをApplicationsに移す。ゲームの読み込み画面から既存の .save を選択。

## 仕様
Electron、公式Rust/WASMエンジン、共用線重ね描画と解像度軽量化、需要ワーカー設定、HTTPキャッシュ。全国規模の性能とMac実機動作は未検証。ネイティブ計算化は未実装。都市データと地図はネット接続が必要。Apple公証未取得、アドホック署名のみ。

ビルドは上流の指定refを取得し、対応ソースと変更パッチを成果物に含める。上流とラッパーはAGPL-3.0、データ等は別ライセンス。個人のセーブはアップロードしない。Actionsの利用枠・実行可否はアカウント設定に依存する。

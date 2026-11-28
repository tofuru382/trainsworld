# RailWorld Mac v0.3

非公式 TrainsWorld Mac 試作版。上流: https://github.com/circularsquare/trainsworld (AGPL-3.0)。

## DMGのダウンロード
1. [Actions](https://github.com/tofuru382/trainsworld/actions) で Build macOS DMG を開く。
2. Run workflow を選ぶ（初回は push でも起動）。
3. 成功した実行の Artifacts から RailWorldMac-arm64 (Apple Silicon) をダウンロード。
4. ZIPを解凍し、DMG内のアプリをApplicationsに移す。ゲームの読み込み画面から既存の .save を選択。

今後の自動ビルドはApple Silicon (ARM64) のみです。

## 仕様
Electron、公式Rust/WASMエンジン、共用線重ね描画と解像度軽量化、需要ワーカー設定、HTTPキャッシュ。全国規模の性能とMac実機動作は未検証。ネイティブ計算化は未実装。都市データと地図はネット接続が必要。Apple公証未取得、アドホック署名のみ。

ビルドは上流の指定refを取得し、対応ソースと変更パッチを成果物に含める。上流とラッパーはAGPL-3.0、データ等は別ライセンス。個人のセーブはアップロードしない。Actionsの利用枠・実行可否はアカウント設定に依存する。

## v0.3
パフォーマンスモードは廃止し、通常の表示・需要計算に統一。ゲーム内の表示・需要設定はそのまま保持します。
大規模な路線一覧は60行単位（混雑度表示は維持）、描画LOD生成を短い処理単位に分割。
Rustの読み込み時に互換性検査と駅座標取得を一度のデコードに統合し、グループの復元処理を索引化。セーブ形式は変更なし。
GitHub Actionsで公式のRustセーブテストと新規の互換性テストを実行してからビルド。Mac実機での速度向上は未計測。
診断メニューから従来のローカル診断ログを開けます。Rustは引き続きWASM。ネイティブ化は未実装。

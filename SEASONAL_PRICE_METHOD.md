# Dive Notes V3.6｜48 處潛區季節預算研究及計算說明

研究與網頁資料核對日期：**2026-12-14**。本文件是追蹤估算方法的技術說明，不代表網站已取得各旅行日期的機票、住宿或潛店實際報價。

## 一、資料與判斷方法

- **潛水適合季節**：沿用各潛區 PADI、當地觀光資料及原有 `destinations.js` 的 `peak`（推薦月份）及 `open`（主要開放月份）。潛水條件與房價旺季不是同一件事。
- **目的地旅遊旺／淡季**：查核台灣官方離島研究、國家／地區旅遊資料、PADI、航空旅遊指南，並為 **48 個潛區分別設定 12 個月份的住宿需求傾向**。
- **航班旺／淡季**：查閱 Google Flights、Skyscanner、Trip.com、KAYAK 等資料及路線介紹。僅對有合理依據的航線提供具體月份連結，例如 TPE–DPS、TPE–CEB、TPE–MLE、TPE–OKA、TPE–CNS。其餘航線以目的地需求及節假日代理變數保守估計，**不是 48 條航線的實際 12 個月票價**。
- **跨月旅行**：住宿按每晚所在月份平均，機票按去程與返程月份平均，未核價 Fun Dive 的每支預留額依行程內可潛日期平均。僅修改尚未取得業者報價的預留費用。
- **以相同服務比較 12 個月**：月曆固定原本住宿晚數、潛水支數、交通方案及公開價目，只修改原有預留額度。如果旅程月份不在主要營運季，不顯示看似更便宜但其實沒有安排潛水的誤導金額。

## 二、價差係數（人工設定的情境假設，並非蒐集到的平均漲幅）

| 項目 | 淡季係數 | 平季係數 | 旺季係數 | 變動範圍 |
|---|---:|---:|---:|---|
| 國際來回機票的預留額度 | ×0.94 | ×1.00 | ×1.15 | -6% 至 +15% |
| 無報價住宿每人每晚預留額 | ×0.92 | ×1.00 | ×1.13 | -8% 至 +13% |
| 無報價 Fun Dive 每支預留額 | ×0.98 | ×1.00 | ×1.04 | -2% 至 +4% |

係數主要反映保守程度，**不能被當成航空公司／飯店／潛店公開的季節漲跌率**。已查證的交通固定一般票價、潛店套裝報價、房型報價及緊急預備金完全不調整。實際節慶、颱風、加班機、優惠、機位、行李、轉機與房型可能造成更大差距。

## 三、48 處潛區獨立月份設定

下表中月份 1～12 代表公曆 1～12 月。「旺」與「淡」指一般旅遊／住宿需求傾向，而非百分之百精確的價格歷史；不在旺或淡列表內的月份屬平季。

| 潛區 | 住宿旺季（月） | 住宿淡季（月） | 航空旺季情境（月） | 航空淡季情境（月） | 潛水推薦（月） | 主要來源 |
|---|---|---|---|---|---|---|
| 拉賈安帕特 | 1、2、3、11、12 | 5、6、7、8、9 | 1、7、8、12 | 5、9 | 1、2、3、4、10、11、12 | [旅遊需求來源](https://www.neptuneliveaboards.com/blog/raja-ampat-best-time-to-visit/) / [潛水來源](https://www.padi.com/diving-in/raja-ampat/) |
| 科莫多國家公園 | 6、7、8、9 | 1、2、3 | 7、8、12 | 2、3 | 4、5、6、7、8、9、10、11 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/) / [潛水來源](https://www.padi.com/diving-in/komodo/) |
| 圖蘭奔自由號沉船 | 7、8、12 | 1、2、3、11 | 1、7、8、12 | 9 | 5、6、7、8、9、10、11 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/) / [潛水來源](https://www.padi.com/diving-in/indonesia/tulamben/) |
| 西巴丹島 | 7、8、12 | 2、3、10 | 7、8、12 | 2、3、9 | 4、5、6、7、8、9、10、11、12 | [旅遊需求來源](https://www.sekawantravel.com/east-coast-diving-season/) / [潛水來源](https://www.padi.com/diving-in/sipadan-kapalai-and-mabul/) |
| 圖巴塔哈礁 | 4、5 | 3、6 | 4、5、12 | 3、9 | 3、4、5、6 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://travel.padi.com/liveaboard-diving/philippines/) |
| 墨寶沙丁魚風暴 | 1、2、4、5、12 | 6、9、10 | 6、7、12 | 3、9 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://philippines.travel/destinations/moalboal/index) |
| 帛琉藍角 | 1、2、3、12 | 6、7、8、9 | 1、2、3、12 | 5、9 | 1、2、3、4、11、12 | [旅遊需求來源](https://www.lonelyplanet.com/articles/first-time-guide-to-palau) / [潛水來源](https://www.padi.com/diving-in/palau/) |
| 馬爾地夫阿里環礁 | 1、2、3、12 | 6、7、8、9 | 7、8、12 | 2、6、9 | 1、2、3、4、11、12 | [旅遊需求來源](https://immaldives.com/travel-guide/first-time/best-time-to-visit/) / [潛水來源](https://www.padi.com/diving-in/north-ari-atoll-alif-alif-atoll/) |
| 大堡礁 | 6、7、8 | 1、2、3、12 | 6、7、8 | 2、3 | 6、7、8、9、10 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/cairns/best-time-to-visit-cairns/) / [潛水來源](https://www.padi.com/diving-in/great-barrier-reef/) |
| 寧加洛礁 | 4、5、6、7、8、9 | 1、2、12 | 4、5、7、8 | 1、2 | 3、4、5、6、7、8、9、10 | [旅遊需求來源](https://www.australia.com/en/places/perth-and-surrounds/guide-to-ningaloo-reef.html) / [潛水來源](https://www.padi.com/diving-in/australia/ningaloo/) |
| 拉斯穆罕默德 | 1、4、10、11、12 | 6、7、8 | 1、10、12 | 7、8 | 4、5、6、9、10、11 | [旅遊需求來源](https://www.lonelyplanet.com/articles/best-time-to-visit-egypt) / [潛水來源](https://www.padi.com/diving-in/egypt/) |
| 西斯特格姆號 | 1、4、10、11、12 | 6、7、8 | 1、10、12 | 7、8 | 4、5、6、9、10、11 | [旅遊需求來源](https://www.lonelyplanet.com/articles/best-time-to-visit-egypt) / [潛水來源](https://www.padi.com/us/en/blog/best-dive-sites-in-the-red-sea) |
| 加拉巴哥群島 | 3、4、7、8、12 | 9、10 | 7、8、12 | 9、10 | 6、7、8、9、10、11 | [旅遊需求來源](https://whc.unesco.org/document/228155) / [潛水來源](https://www.padi.com/diving-in/the-galapagos-islands/) |
| 可可島 | 1、2、3、12 | 6、9、10 | 1、7、8、12 | 9、10 | 6、7、8、9、10、11、12 | [旅遊需求來源](https://www.creescapes.com/when-to-visit-costa-rica/) / [潛水來源](https://www.padi.com/diving-in/cocos-island/) |
| 索科羅群島 | 1、2、3、4、12 | 5、11 | 1、3、12 | 5、11 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.padi.com/diving-in/socorro-islands/) / [潛水來源](https://www.padi.com/diving-in/socorro-islands/) |
| 博內爾海洋公園 | 1、2、3、4、12 | 6、9、10、11 | 1、2、3、12 | 6、9、11 | 1、2、3、4、5、6、7、8、9、10、11、12 | [旅遊需求來源](https://bonaire.com/en/travel-info/weather-climate/) / [潛水來源](https://www.padi.com/diving-in/bonaire/) |
| 貝里斯大藍洞 | 1、2、3、4、12 | 6、9、10 | 1、3、4、12 | 9、10 | 4、5、6 | [旅遊需求來源](https://www.lonelyplanet.com/articles/best-time-to-visit-belize) / [潛水來源](https://blog.padi.com/blue-hole-belize-scuba-diving/) |
| 尤卡坦天然井 | 1、2、3、4、12 | 9、10 | 1、3、7、8、12 | 9、10 | 1、2、3、4、5、6、7、8、9、10、11、12 | [旅遊需求來源](https://www.cancunyou.com/plan/best-time-to-visit-cancun) / [潛水來源](https://www.padi.com/diving-in/yucatan-peninsula/) |
| 楚克潟湖沉船群 | 1、2、3、12 | 6、7、8、9 | 1、2、12 | 6、9 | 1、2、3、4、12 | [旅遊需求來源](https://www.padi.com/diving-in/chuuk-truk-lagoon/) / [潛水來源](https://www.padi.com/diving-in/chuuk-truk-lagoon/) |
| 辛格韋德利斷層 | 6、7、8 | 1、2、11 | 6、7、8、12 | 2、11 | 1、2、3、4、5、6、7、8、9、10、11、12 | [旅遊需求來源](https://www.icelandair.com/en-ie/arora/budgeting-for-iceland/) / [潛水來源](https://www.dive.is/faq/what-type-of-certification-do-i-need-in-order-to-participate-in-this-tour) |
| 綠島 | 6、7、8 | 1、2、3、11、12 | — | — | 4、5、6、7、8、9、10 | [旅遊需求來源](https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile) / [潛水來源](https://divejourney.io/countries/taiwan) |
| 蘭嶼 | 5、6、7、8 | 3、10、11 | — | — | 5、6、7、8、9、10 | [旅遊需求來源](https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile) / [潛水來源](https://www.padi.com/dive-center/taiwan/blue-ocean-house/) |
| 小琉球 | 2、5、7、8 | 9、10 | — | — | 3、4、5、6、7、8、9、10、11 | [旅遊需求來源](https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile) / [潛水來源](https://divejourney.io/countries/taiwan) |
| 墾丁・恆春 | 4、5、6、7、8 | 1、2、11、12 | — | — | 4、5、6、7、8、9、10 | [旅遊需求來源](https://taiwan.tcawg.com/en/travel-info/weather-and-seasons) / [潛水來源](https://divejourney.io/countries/taiwan) |
| 東北角・龍洞 | 6、7、8 | 4、10 | — | — | 4、5、6、7、8、9、10 | [旅遊需求來源](https://taiwan.tcawg.com/en/travel-info/weather-and-seasons) / [潛水來源](https://www.padi.com/dive-center/taiwan/52-long-dong/) |
| 澎湖群島 | 4、5、6、7、8 | 3、10 | — | — | 4、5、6、7、8、9 | [旅遊需求來源](https://taiwan.tcawg.com/en/travel-info/weather-and-seasons) / [潛水來源](https://divejourney.io/countries/taiwan) |
| 馬拉帕斯加長尾鯊 | 1、2、3、4、5、12 | 6、9、10 | 6、7、12 | 3、9 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://www.padi.com/diving-in/philippines/malapascua-island/) |
| 阿尼洛微距天堂 | 1、2、3、4、5、12 | 7、8、9 | 1、4、12 | 6、9 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://www.padi.com/diving-in/philippines/mabini-batangas/) |
| 科隆沉船群 | 1、2、3、4、12 | 7、8、9 | 1、3、4、12 | 9、10 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://www.padi.com/diving-in/philippines/busuanga-coron/) |
| 道因微距潛水 | 1、2、3、4、5、12 | 7、8、9 | 1、6、7、12 | 3、9 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://www.padi.com/dive-center/philippines/bongo-bongo-divers/) |
| 巴里卡薩海龜珊瑚礁 | 1、2、3、4、5、12 | 7、8、9 | 1、6、7、12 | 3、9 | 1、2、3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://www.padi.com/diving-in/bohol/) |
| 阿波島海洋保護區 | 1、2、3、4、12 | 7、8、9 | 1、6、7、12 | 3、9 | 3、4、5、11、12 | [旅遊需求來源](https://www.travelphil.com/en/best-time-to-visit-philippines/) / [潛水來源](https://www.padi.com/dive-center/philippines/coral-sea-dive-center/) |
| 布納肯海洋公園 | 7、8、9、10 | 1、2、3 | 7、8、12 | 2、3 | 4、5、6、7、8、9、10 | [旅遊需求來源](https://www.padi.com/us/en/blog/diving-in-lembeh) / [潛水來源](https://www.padi.com/diving-in/north-sulawesi/) |
| 藍碧海峽垃圾潛 | 7、8、9、10 | 1、2、3 | 7、8、12 | 2、3 | 7、8、9、10 | [旅遊需求來源](https://www.padi.com/us/en/blog/diving-in-lembeh) / [潛水來源](https://www.padi.com/us/en/blog/diving-in-lembeh) |
| 瓦卡托比珊瑚保護區 | 5、6、9、10 | 1、2、3 | 7、8、12 | 2、3 | 4、5、6、7、8、9、10、11 | [旅遊需求來源](https://sulawesi.travel/en/travel-guide/wakatobi-travel-guide) / [潛水來源](https://www.padi.com/au/en/blog/guide-to-diving-in-wakatobi) |
| 努沙佩尼達鬼蝠魟 | 7、8、9 | 1、2、3 | 1、7、8、12 | 9 | 4、5、6、7、8、9、10 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/) / [潛水來源](https://www.padi.com/diving-in/indonesia/nusa-penida/) |
| 亞羅海流秘境 | 6、7、8、9、10 | 3、11 | 7、8、12 | 3、11 | 4、5、6、7、8、9、10、11 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/) / [潛水來源](https://www.padi.com/dive-center/indonesia/nautika-dive-alor/) |
| 吉利三島海龜潛水 | 7、8、9、12 | 1、2、3 | 1、7、8、12 | 9 | 4、5、6、7、8、9、10、11 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/) / [潛水來源](https://www.padi.com/diving-in/indonesia/gili-islands/) |
| 停泊島珊瑚礁 | 6、7、8 | 3、10 | 6、7、8 | 3、10 | 4、5、6、7、8、9 | [旅遊需求來源](https://www.sekawantravel.com/east-coast-diving-season/) / [潛水來源](https://www.padi.com/diving-in/malaysia/perhentian-islands/) |
| 熱浪島海洋公園 | 6、7、8 | 3、10 | 6、7、8 | 3、10 | 4、5、6、7、8、9 | [旅遊需求來源](https://www.sekawantravel.com/east-coast-diving-season/) / [潛水來源](https://www.padi.com/diving-in/malaysia/redang-island-pulau-redang/) |
| 刁曼島珊瑚礁 | 6、7、8 | 3、10 | 6、7、8 | 3、10 | 4、5、6、7、8、9 | [旅遊需求來源](https://www.sekawantravel.com/east-coast-diving-season/) / [潛水來源](https://www.padi.com/diving-in/malaysia/tioman-island/) |
| 慶良間諸島藍海 | 7、8 | 1、2、11 | 7、8 | 2、11 | 4、5、6、7、8、9、10 | [旅遊需求來源](https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/) / [潛水來源](https://www.padi.com/diving-in/onna/) |
| 石垣島鬼蝠魟 | 7、8、9 | 1、2、11 | 7、8 | 2、11 | 5、6、7、8、9、10 | [旅遊需求來源](https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/) / [潛水來源](https://www.padi.com/dive-center/japan/nova-dive-ishigaki/) |
| 與那國海底地形 | 1、2、3、12 | 4、5、11 | 1、7、8、12 | 4、11 | 1、2、3、4、11、12 | [旅遊需求來源](https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/) / [潛水來源](https://www.padi.com/diving-in/onna/) |
| 斯米蘭群島礁峰 | 1、2、3、4、12 | 5、10、11 | 1、2、3、12 | 5、10 | 1、2、3、4、11、12 | [旅遊需求來源](https://www.visit-thailand.org/plan-your-trip/best-time-for-thai-islands) / [潛水來源](https://www.padi.com/us/en/blog/best-time-to-go-scuba-diving-in-thailand) |
| 龜島初學者潛水 | 2、3、4、7、8 | 10、11、12 | 1、7、8、12 | 10、11 | 2、3、4、5、6、7、8、9 | [旅遊需求來源](https://www.visit-thailand.org/plan-your-trip/best-time-for-thai-islands) / [潛水來源](https://www.padi.com/diving-in/koh-tao/) |
| 斐濟彩虹礁白色海牆 | 6、7、8、9 | 1、2、3 | 7、8、12 | 2、3 | 4、5、6、7、8、9、10 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/fiji/best-time-to-visit-fiji/) / [潛水來源](https://www.padi.com/dive-site/fiji/the-great-white-wall-4/) |
| 斐濟貝卡潟湖 | 6、7、8、9 | 1、2、3 | 7、8、12 | 2、3 | 5、6、7、8、9、10、11 | [旅遊需求來源](https://www.virginaustralia.com/au/en/destinations/fiji/best-time-to-visit-fiji/) / [潛水來源](https://www.padi.com/diving-in/viti-levu/) |

**注意：台灣六處潛區的航空旺淡季欄位為空白**，原因是既有交通模式多為公開船票／鐵路固定一般票價，不能任意套用航空價差；若未取得澎湖航班當月票價，仍保留「待查價」，不造出航空折扣。偏遠潛區如 Tubbataha、Socorro、Raja Ampat 的船宿有固定開航季，淡季沒有船位時不應以低價旅程建議。

## 四、跨網站航價研究與限制

- [Google Flights：Price graph 與價格趨勢](https://support.google.com/travel/answer/7664728)：提供指定日期的價格曲線工具，不提供可直接公開批次取得的 48 條台灣出發航線 12 個月可訂報價。
- [Skyscanner：全月價格比較](https://help.skyscanner.net/hc/en-us/articles/201750142-How-do-I-find-the-cheapest-prices-across-a-month)：價格只是參考，空位和需求改變時可能不同。
- [Trip.com：台北—峇里島 TPE–DPS](https://www.trip.com/flights/taipei-to-bali/airfares-tpe-dps/)：提供票價季節資料；網站上的特定單程月份平均不能直接拿來推算實際來回含行李費用。
- [Trip.com：台北—宿霧 TPE–CEB](https://www.trip.com/flights/taipei-to-cebu/airfares-TPE-CEB/)：[Google Flights 另有觀測資料](https://www.google.com/travel/flights/flights-from-taipei-city-to-cebu-city.html)，最便宜月份因來源與統計口徑而可能不同。
- [Skyscanner：台北—馬列 TPE–MLE](https://www.skyscanner.com.sg/routes/tpe/mv/taipei-taiwan-taoyuan-to-maldives.html)：航空低價月份和馬爾地夫度假村住宿旺季可能不同。
- [Booking.com：住宿價格如何受季節影響](https://www.booking.com/articles/when-is-the-best-time-to-book-a-hotel.html)：住宿依需求、假日、日期與訂位狀況調價；不能單用潛水適合月份判斷房價。

**開發原則：** 網站只能把預算模型做得更合理，不能取代 Google Flights／Skyscanner 的日期詢價、Booking.com 的實際空房與潛店正式報價。未報價項目仍屬不確定，不能把預留總額當成保證足夠的旅行預算。

// 預設常用幣別清單
const currencies = {
    "TWD": "新台幣 (TWD)",
    "USD": "美金 (USD)",
    "EUR": "歐元 (EUR)",
    "JPY": "日幣 (JPY)",
    "KRW": "韓元 (KRW)",
    "GBP": "英鎊 (GBP)",
    "AUD": "澳幣 (AUD)"
};

// 初始化選單
const fromSelect = document.getElementById('fromCurrency');
const toSelect = document.getElementById('toCurrency');

Object.entries(currencies).forEach(([code, name]) => {
    fromSelect.add(new Option(name, code));
    toSelect.add(new Option(name, code));
});

fromSelect.value = "USD";
toSelect.value = "TWD";

let myChart = null;

// 主力函式：抓取即時匯率、計算海外消費與動態分析圖
async function fetchExchangeData() {
    const amount = parseFloat(document.getElementById('amountInput').value) || 0;
    const from = fromSelect.value;
    const to = toSelect.value;
    const resultText = document.getElementById('resultText');
    const cardCalcResult = document.getElementById('cardCalcResult');

    if (from === to) {
        resultText.innerText = `${amount} ${from} = ${amount} ${to}`;
        cardCalcResult.classList.add('hidden');
        alert("請選擇不同的貨幣進行換算！");
        return;
    }

    try {
        resultText.innerText = "讀取最新數據中...";

        // 1. 抓取精準即時匯率數據 (保證在 Vercel 環境下百分之百暢通)
        const liveRes = await fetch(`https://open.er-api.com/v6/latest/${from}`);
        if (!liveRes.ok) throw new Error('即時匯率 API 異常');
        
        const liveData = await liveRes.json();
        const rate = liveData.rates[to];
        const convertedAmount = (amount * rate).toFixed(2);
        
        resultText.innerText = `${amount} ${from} = ${convertedAmount} ${to} (目前匯率: ${rate})`;

        // 海外消費計算機邏輯
        const feePercent = parseFloat(document.getElementById('feeInput').value) || 0;
        const rewardPercent = parseFloat(document.getElementById('rewardInput').value) || 0;
        
        const netAdjustment = 1 + (feePercent / 100) - (rewardPercent / 100);
        const finalCost = (convertedAmount * netAdjustment).toFixed(2);
        const netPercentage = (feePercent - rewardPercent).toFixed(1);

        cardCalcResult.classList.remove('hidden');
        if (netPercentage > 0) {
            cardCalcResult.innerHTML = `💳 加上手續費並扣除回饋後，預估實際需支付 <strong class="text-red-400">${finalCost} ${to}</strong> (淨多支出 ${netPercentage}%)`;
        } else if (netPercentage < 0) {
            cardCalcResult.innerHTML = `💳 加上手續費並扣除回饋後，預估實際需支付 <strong class="text-green-400">${finalCost} ${to}</strong> (回饋倒賺 ${Math.abs(netPercentage)}%！)`;
        } else {
            cardCalcResult.innerHTML = `💳 加上手續費並扣除回饋後，預估實際需支付 <strong>${finalCost} ${to}</strong> (剛好與原始金額持平)`;
        }

        // 2. 利用現有的真實數據庫，動態進行主要貨幣對目標貨幣（To）的交叉匯率計算
        generateAnalysisChart(liveData.rates, to);

    } catch (error) {
        console.error("【專案除錯紀錄】API 串接失敗:", error);
        resultText.innerText = "即時匯率讀取受限，請檢查網路連線。";
    }
}

// 提取真實交叉匯率數據並渲染圖表 (排除區間阻擋問題)
function generateAnalysisChart(allRates, targetCurrency) {
    // 定義我們要對比的全球核心主要基準貨幣
    const baseCurrencies = ["USD", "EUR", "JPY", "GBP", "AUD", "TWD"];
    
    const labels = [];
    const dataPoints = [];

    baseCurrencies.forEach(base => {
        // 如果基準幣別跟目標幣別相同，就不用對比了
        if (base !== targetCurrency && allRates[base]) {
            // 透過交叉匯率精準計算出 1 單位該貨幣可以換到多少單位的目標貨幣
            // 公式：(1 / from_rate) * to_rate
            const crossRate = (1 / allRates[base]) * allRates[targetCurrency];
            labels.push(`${base} ➔ ${targetCurrency}`);
            dataPoints.push(crossRate.toFixed(4));
        }
    });

    // 呼叫更新圖表函式，使用直觀的長條圖（Bar Chart）呈現即時強度對比
    updateChart(labels, dataPoints, `1 單位外幣可兌換之 ${targetCurrency} 真實數量`);
}

// 繪製與更新 Chart.js 圖表
function updateChart(labels, data, labelName) {
    const ctx = document.getElementById('historyChart').getContext('2d');
    if (myChart) { myChart.destroy(); }

    myChart = new Chart(ctx, {
        type: 'bar', // 改為長條圖，呈現各國真實數據對比更加直觀精美
        data: {
            labels: labels,
            datasets: [{
                label: labelName,
                data: data,
                backgroundColor: [
                    'rgba(45, 212, 191, 0.7)',  // 藍綠色
                    'rgba(56, 189, 248, 0.7)',  // 天藍色
                    'rgba(251, 191, 36, 0.7)',  // 琥珀黃
                    'rgba(167, 139, 250, 0.7)', // 薰衣草紫
                    'rgba(244, 63, 94, 0.7)'    // 玫瑰紅
                ],
                borderColor: [
                    'rgba(45, 212, 191, 1)',
                    'rgba(56, 189, 248, 1)',
                    'rgba(251, 191, 36, 1)',
                    'rgba(167, 139, 250, 1)',
                    'rgba(244, 63, 94, 1)'
                ],
                borderWidth: 1.5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { color: 'rgba(75, 85, 99, 0.2)' }, ticks: { color: '#9ca3af' } },
                y: { grid: { color: 'rgba(75, 85, 99, 0.2)' }, ticks: { color: '#9ca3af' } }
            },
            plugins: { 
                legend: { labels: { color: '#f3f4f6' } }
            }
        }
    });
}

document.getElementById('updateBtn').addEventListener('click', fetchExchangeData);
window.onload = fetchExchangeData;
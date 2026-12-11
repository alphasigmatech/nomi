// A deterministic stand-in for the external widget, used only in browser tests.
module.exports = `(() => {
 const script = document.currentScript;
 if (!script?.parentElement) return;
 const config = JSON.parse(script.textContent);
 const frame = document.createElement('iframe');
 frame.dataset.symbol = config.symbol;
 frame.srcdoc = '<html><body>TradingView test chart</body></html>';
 script.parentElement.querySelector('.tradingview-widget-container__widget').append(frame);
})();`;

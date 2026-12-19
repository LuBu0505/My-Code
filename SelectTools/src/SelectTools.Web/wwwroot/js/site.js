(function () {
    'use strict';

    // ---------------- 工具 ----------------

    /** 取页面上的防伪令牌 */
    function antiForgeryToken() {
        var input = document.querySelector('input[name="__RequestVerificationToken"]');
        return input ? input.value : '';
    }

    /** 轻提示 */
    function toast(message, isError) {
        var stack = document.getElementById('toastStack');
        if (!stack) return;

        var el = document.createElement('div');
        el.className = 'mini-toast' + (isError ? ' is-error' : '');
        el.textContent = message;
        stack.appendChild(el);

        setTimeout(function () {
            el.style.transition = 'opacity .25s';
            el.style.opacity = '0';
            setTimeout(function () { el.remove(); }, 250);
        }, 2000);
    }

    /** 更新顶部购物车角标 */
    function updateBadge(count) {
        var badge = document.getElementById('cartBadge');
        if (!badge) return;

        badge.textContent = count;
        badge.classList.toggle('d-none', count <= 0);

        if (count > 0) {
            badge.classList.remove('bump');
            void badge.offsetWidth; // 强制重排以重启动画
            badge.classList.add('bump');
        }
    }

    /** 统一的购物车接口调用 */
    function cartRequest(url, payload) {
        var body = new URLSearchParams(payload);
        body.append('__RequestVerificationToken', antiForgeryToken());

        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: body.toString(),
            credentials: 'same-origin'
        }).then(function (res) {
            if (res.status === 401 || res.redirected) {
                throw new Error('登录状态已失效，请重新登录');
            }
            if (!res.ok) throw new Error('网络请求失败，请重试');
            return res.json();
        });
    }

    function formatMoney(value) {
        return '¥' + Number(value).toFixed(2);
    }

    // ---------------- 首页：卡片加购 ----------------

    function bindToyStepper() {
        document.querySelectorAll('[data-cart-action]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var action = btn.getAttribute('data-cart-action');
                var toyId = btn.getAttribute('data-toy-id');
                var card = btn.closest('[data-toy-card]');
                if (!toyId) return;

                var url = action === 'add' ? '/Cart/Add' : '/Cart/Decrease';

                btn.disabled = true;
                cartRequest(url, { toyId: toyId, qty: 1 })
                    .then(function (result) {
                        if (!result.success) {
                            toast(result.message || '操作失败', true);
                            return;
                        }

                        updateBadge(result.totalCount);

                        if (card) {
                            var qtyEl = card.querySelector('[data-qty]');
                            var minusBtn = card.querySelector('[data-cart-action="decrease"]');

                            if (qtyEl) {
                                qtyEl.textContent = result.quantity;
                                qtyEl.classList.toggle('zero', result.quantity === 0);
                            }
                            if (minusBtn) minusBtn.disabled = result.quantity === 0;
                            card.classList.toggle('in-cart', result.quantity > 0);
                        }
                    })
                    .catch(function (err) { toast(err.message, true); })
                    .finally(function () { btn.disabled = false; });
            });
        });
    }

    // ---------------- 购物车页 ----------------

    function refreshCartTotals(result) {
        updateBadge(result.totalCount);

        var totalQtyEl = document.getElementById('cartTotalQty');
        var totalAmountEl = document.getElementById('cartTotalAmount');
        if (totalQtyEl) totalQtyEl.textContent = result.totalCount;
        if (totalAmountEl) totalAmountEl.textContent = formatMoney(result.totalAmount);

        // 购物车空了就刷新页面显示空状态
        if (result.totalCount === 0) {
            window.location.reload();
        }
    }

    function bindCartPage() {
        var page = document.getElementById('cartPage');
        if (!page) return;

        // 数量增减
        page.querySelectorAll('[data-cart-row-action]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var action = btn.getAttribute('data-cart-row-action');
                var toyId = btn.getAttribute('data-toy-id');
                var row = btn.closest('[data-cart-row]');

                var url = action === 'add' ? '/Cart/Add' : '/Cart/Decrease';

                btn.disabled = true;
                cartRequest(url, { toyId: toyId, qty: 1 })
                    .then(function (result) {
                        if (!result.success) {
                            toast(result.message || '操作失败', true);
                            return;
                        }

                        if (result.quantity === 0) {
                            if (row) row.remove();
                        } else if (row) {
                            var input = row.querySelector('[data-qty-input]');
                            var sub = row.querySelector('[data-subtotal]');
                            var price = parseFloat(row.getAttribute('data-price') || '0');
                            if (input) input.value = result.quantity;
                            if (sub) sub.textContent = formatMoney(price * result.quantity);
                        }

                        refreshCartTotals(result);
                    })
                    .catch(function (err) { toast(err.message, true); })
                    .finally(function () { btn.disabled = false; });
            });
        });

        // 直接输入数量
        page.querySelectorAll('[data-qty-input]').forEach(function (input) {
            input.addEventListener('change', function () {
                var toyId = input.getAttribute('data-toy-id');
                var row = input.closest('[data-cart-row]');
                var qty = parseInt(input.value, 10);

                if (isNaN(qty) || qty < 1) qty = 1;
                if (qty > 999) qty = 999;
                input.value = qty;

                cartRequest('/Cart/SetQuantity', { toyId: toyId, quantity: qty })
                    .then(function (result) {
                        if (!result.success) {
                            toast(result.message || '操作失败', true);
                            return;
                        }
                        if (row) {
                            var sub = row.querySelector('[data-subtotal]');
                            var price = parseFloat(row.getAttribute('data-price') || '0');
                            if (sub) sub.textContent = formatMoney(price * result.quantity);
                        }
                        refreshCartTotals(result);
                    })
                    .catch(function (err) { toast(err.message, true); });
            });
        });

        // 移除条目
        page.querySelectorAll('[data-cart-remove]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var toyId = btn.getAttribute('data-toy-id');
                var row = btn.closest('[data-cart-row]');

                cartRequest('/Cart/Remove', { toyId: toyId })
                    .then(function (result) {
                        if (!result.success) {
                            toast(result.message || '操作失败', true);
                            return;
                        }
                        if (row) row.remove();
                        toast('已移出购物车');
                        refreshCartTotals(result);
                    })
                    .catch(function (err) { toast(err.message, true); });
            });
        });
    }

    // ---------------- 首页分类锚点高亮 ----------------

    function bindCategoryScrollSpy() {
        var links = document.querySelectorAll('[data-cat-link]');
        var sections = document.querySelectorAll('[data-cat-section]');
        if (links.length === 0 || sections.length === 0) return;

        function activate(id) {
            links.forEach(function (a) {
                a.classList.toggle('active', a.getAttribute('data-cat-link') === id);
            });
        }

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    activate(entry.target.getAttribute('data-cat-section'));
                }
            });
        }, { rootMargin: '-88px 0px -70% 0px', threshold: 0 });

        sections.forEach(function (s) { observer.observe(s); });
    }

    // ---------------- 图片上传预览 ----------------

    function bindImagePreview() {
        var input = document.getElementById('imageFileInput');
        if (!input) return;

        var preview = document.getElementById('imagePreview');
        var placeholder = document.getElementById('imagePlaceholder');
        var removeFlag = document.getElementById('removeImageFlag');

        input.addEventListener('change', function () {
            var file = input.files && input.files[0];
            if (!file) return;

            var maxMB = parseInt(input.getAttribute('data-max-mb') || '5', 10);
            if (file.size > maxMB * 1024 * 1024) {
                toast('图片大小不能超过 ' + maxMB + ' MB', true);
                input.value = '';
                return;
            }

            var reader = new FileReader();
            reader.onload = function (e) {
                if (preview) {
                    preview.src = e.target.result;
                    preview.classList.remove('d-none');
                }
                if (placeholder) placeholder.classList.add('d-none');
                if (removeFlag) removeFlag.checked = false;
            };
            reader.readAsDataURL(file);
        });

        // 勾选"移除图片"时同步清掉预览
        if (removeFlag) {
            removeFlag.addEventListener('change', function () {
                if (removeFlag.checked) {
                    input.value = '';
                    if (preview) preview.classList.add('d-none');
                    if (placeholder) placeholder.classList.remove('d-none');
                }
            });
        }
    }

    // ---------------- 通用确认 ----------------

    function bindConfirmForms() {
        document.querySelectorAll('form[data-confirm]').forEach(function (form) {
            form.addEventListener('submit', function (e) {
                if (!window.confirm(form.getAttribute('data-confirm'))) {
                    e.preventDefault();
                }
            });
        });
    }

    // ---------------- 初始化 ----------------

    document.addEventListener('DOMContentLoaded', function () {
        bindToyStepper();
        bindCartPage();
        bindCategoryScrollSpy();
        bindImagePreview();
        bindConfirmForms();
    });

    // ---------------- 快捷登录二维码：复制链接 ----------------

    /** 复制指定输入框的链接内容，带降级方案与轻提示 */
    window.copyQrUrl = function (inputId, btn) {
        var input = document.getElementById(inputId);
        if (!input) return;

        var done = function () {
            var old = btn.textContent;
            btn.textContent = '已复制';
            setTimeout(function () { btn.textContent = old; }, 1200);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(input.value).then(done, function () {
                fallbackCopy(input); done();
            });
        } else {
            fallbackCopy(input); done();
        }
    };

    function fallbackCopy(input) {
        try {
            input.select();
            input.setSelectionRange(0, 99999);
            document.execCommand('copy');
            input.blur();
        } catch (e) { /* 忽略降级失败 */ }
    }
})();

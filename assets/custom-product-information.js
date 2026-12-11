function initProductInformation(scope = document) {

    const descriptions = scope.querySelectorAll(
        '.custom-product-description'
    );

    descriptions.forEach(function (description) {

        if (description.dataset.initialized === 'true') return;

        description.dataset.initialized = 'true';

        const content = description.querySelector(
            '.product-description-content'
        );

        const button = description.querySelector(
            '.description-toggle'
        );

        if (!content || !button) return;

        button.addEventListener('click', function () {

            const isExpanded =
                button.getAttribute('aria-expanded') === 'true';

            button.setAttribute('aria-expanded', String(!isExpanded));

            content.classList.toggle('expanded', !isExpanded);

            button.textContent = isExpanded
                ? 'Show more'
                : 'Show less';

        });

    });

}
if (typeof subscribe === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') {
    subscribe(PUB_SUB_EVENTS.variantChange, function (event) {
        const variant = event.data.variant;

        if (!variant) return;

        const skuElement = document.querySelector('[data-variant-sku]');
        const availabilityElement = document.querySelector('[data-variant-availability]');

        if (skuElement) {
            skuElement.textContent = variant.sku || 'N/A';
        }

        if (availabilityElement) {
            availabilityElement.textContent = variant.available ? 'In Stock' : 'Sold Out';

            availabilityElement.classList.toggle('variant-in-stock', variant.available);
            availabilityElement.classList.toggle('variant-sold-out', !variant.available);
        }
    });
}
document.addEventListener('DOMContentLoaded', function () {
    initProductInformation();
});

document.addEventListener('shopify:section:load', function (event) {
    initProductInformation(event.target);
});
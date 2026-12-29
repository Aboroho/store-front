import Link from 'next/link';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { sanitizeRichHtml } from '@/lib/seo/sanitize-html';
import { DELIVERY_ESTIMATES } from '@/config/commercial';
import type { DeliveryOverview, DeliveryRateView } from '@/features/commerce/delivery';
import type { ProductDetailView } from '@/features/catalog/types';

/**
 * Product narrative, specifications and policy detail. Server-rendered HTML.
 *
 * Delivery charges shown here come from BMS (`GET /shipping/methods`); when BMS has no
 * shipping configuration the charges are omitted rather than guessed. Policy copy links
 * to the published policy pages instead of paraphrasing terms the store may not offer.
 */
export function ProductInfo({
  product,
  delivery,
}: {
  product: ProductDetailView;
  delivery: DeliveryOverview;
}) {
  const descriptionHtml = sanitizeRichHtml(product.descriptionHtml);
  const uniqueRates = [delivery.insideDhaka, delivery.outsideDhaka]
    .filter((rate): rate is DeliveryRateView => rate !== null)
    .filter((rate, position, all) => all.findIndex((entry) => entry.label === rate.label) === position);

  return (
    <div className="mt-12 md:mt-16">
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:gap-12">
        <div>
          <h2 className="mb-3 font-display text-2xl text-ink">Details</h2>
          {descriptionHtml ? (
            <div
              className="prose-tasnim max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-xl [&_h2]:text-ink [&_li]:my-1 [&_p]:mb-3 [&_strong]:text-ink [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: descriptionHtml }}
            />
          ) : (
            <p className="max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft">
              Full details for this piece are being finalised. Message our team and we will answer
              any question about material, fit or sizing.
            </p>
          )}

          {product.specifications.length > 0 ? (
            <div className="mt-10">
              <h2 className="mb-3 font-display text-2xl text-ink">Specifications</h2>
              <dl className="divide-y divide-line border-y border-line">
                {product.specifications.map((specification) => (
                  <div key={specification.label} className="flex gap-4 py-2.5 text-[0.875rem]">
                    <dt className="w-32 shrink-0 text-ink-soft">{specification.label}</dt>
                    <dd className="text-ink">{specification.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>

        <aside className="md:pt-1">
          <Accordion type="single" collapsible defaultValue="delivery" className="border-t border-line">
            {product.sizeGuide ? (
              <AccordionItem value="size-guide">
                <AccordionTrigger>
                  {product.sizeGuide.title || 'Size guide'}
                </AccordionTrigger>
                <AccordionContent>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[0.8125rem]">
                      <thead>
                        <tr className="border-b border-line">
                          {product.sizeGuide.columns.map((column) => (
                            <th
                              key={column}
                              scope="col"
                              className="py-1.5 pr-3 font-medium text-ink-soft"
                            >
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {product.sizeGuide.rows.map((row, rowIndex) => (
                          <tr key={`row-${rowIndex}`} className="border-b border-line/60 last:border-0">
                            {row.map((cell, cellIndex) => (
                              <td
                                key={`cell-${rowIndex}-${cellIndex}`}
                                className="py-1.5 pr-3 tabular-nums text-ink"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {product.sizeGuide.notes ? (
                    <p className="mt-2 text-[0.8125rem]">{product.sizeGuide.notes}</p>
                  ) : null}
                  <p className="mt-2 text-[0.75rem] text-ink-soft">
                    Measurements are a reference. If you are between sizes, our team is happy to
                    advise.
                  </p>
                </AccordionContent>
              </AccordionItem>
            ) : null}
            <AccordionItem value="delivery">
              <AccordionTrigger>Delivery</AccordionTrigger>
              <AccordionContent>
                {uniqueRates.length > 0 ? (
                  <ul className="space-y-1">
                    {uniqueRates.map((rate) => (
                      <li key={rate.label} className="flex items-baseline justify-between gap-3">
                        <span>{rate.label}</span>
                        <span className="tabular-nums text-ink">{rate.chargeLabel}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-2 text-[0.8125rem]">{DELIVERY_ESTIMATES.timing}</p>
                {product.requiresVariantSelection ? (
                  <p className="mt-1 text-[0.8125rem]">
                    Preorder pieces are sourced after ordering and may take longer.
                  </p>
                ) : null}
                <Link
                  href="/shipping-policy"
                  className="mt-2 inline-block text-[0.8125rem] text-primary underline-offset-4 hover:underline"
                >
                  Shipping policy
                </Link>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="returns">
              <AccordionTrigger>Returns &amp; exchange</AccordionTrigger>
              <AccordionContent>
                <p>
                  If something is not right, contact our team and we will review a return or
                  exchange under our published policy.
                </p>
                <Link
                  href="/return-and-exchange"
                  className="mt-2 inline-block text-[0.8125rem] text-primary underline-offset-4 hover:underline"
                >
                  Read the policy
                </Link>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="payment">
              <AccordionTrigger>Payment</AccordionTrigger>
              <AccordionContent>
                <p>Pay cash when your order is delivered.</p>
                <p className="mt-2">
                  There is no online payment at checkout — our team confirms every order by phone
                  before dispatch.
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </aside>
      </div>
    </div>
  );
}

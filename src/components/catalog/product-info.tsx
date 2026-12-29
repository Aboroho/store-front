import Link from 'next/link';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { sanitizeRichHtml } from '@/lib/seo/sanitize-html';
import { DELIVERY_ESTIMATES, POLICY_SUMMARY } from '@/config/commercial';
import type { ProductDetailView } from '@/features/catalog/types';

/** Product narrative, specifications and policy detail. Server-rendered HTML. */
export function ProductInfo({ product }: { product: ProductDetailView }) {
  const descriptionHtml = sanitizeRichHtml(product.descriptionHtml);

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
            <AccordionItem value="delivery">
              <AccordionTrigger>Delivery</AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-1.5">
                  <li>
                    {DELIVERY_ESTIMATES.insideDhaka.label}: {DELIVERY_ESTIMATES.insideDhaka.timing.toLowerCase()}.
                  </li>
                  <li>
                    {DELIVERY_ESTIMATES.outsideDhaka.label}: {DELIVERY_ESTIMATES.outsideDhaka.timing.toLowerCase()}.
                  </li>
                  <li>{DELIVERY_ESTIMATES.preorder.timing}.</li>
                </ul>
                <p className="mt-2 text-[0.8125rem]">{DELIVERY_ESTIMATES.disclaimer}</p>
                <Link href="/shipping-policy" className="mt-2 inline-block text-[0.8125rem] text-primary underline-offset-4 hover:underline">
                  Shipping policy
                </Link>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="returns">
              <AccordionTrigger>Returns &amp; exchange</AccordionTrigger>
              <AccordionContent>
                <p>{POLICY_SUMMARY.returns}</p>
                <p className="mt-2">{POLICY_SUMMARY.exchange}</p>
                <Link href="/return-and-exchange" className="mt-2 inline-block text-[0.8125rem] text-primary underline-offset-4 hover:underline">
                  Read the policy
                </Link>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="payment">
              <AccordionTrigger>Payment</AccordionTrigger>
              <AccordionContent>
                <p>{POLICY_SUMMARY.cod}</p>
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

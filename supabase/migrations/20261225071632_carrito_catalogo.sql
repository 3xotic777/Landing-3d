-- One order may ship prints, deliver ZIP files, or do both. Keep the original
-- single-file contract and staff access to the item breakdown. Only the order
-- service can read the file revisions and the customer's proof hash.
alter table public.shop_orders
  add column download_paths text[],
  drop constraint shop_delivery,
  drop constraint shop_orders_check3,
  add constraint shop_order_items check (
    items is null or (
      jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 80
      and (kind = 'physical' or download_paths is not null)
    )
  ),
  add constraint shop_delivery check (
    (download_paths is null and (
      (kind = 'digital' and zone = 'digital' and quantity = 1
         and file_path is not null and file_path ~ '^[a-z0-9-]+/[0-9a-f]{20}[.]zip$'
         and claim_hash is not null and claim_hash ~ '^[0-9a-f]{64}$')
      or (kind = 'physical' and zone <> 'digital' and file_path is null and claim_hash is null
          and (items is null or not jsonb_path_exists(items, '$[*] ? (@.variant == "digital")')))
    ))
    or (download_paths is not null and items is not null and file_path is null
        and claim_hash is not null and claim_hash ~ '^[0-9a-f]{64}$'
        and quantity = 1 and cardinality(download_paths) between 1 and 80
        and array_ndims(download_paths) = 1 and array_lower(download_paths, 1) = 1
        and array_position(download_paths, null) is null
        and array_to_string(download_paths, ',') ~ '^[a-z0-9-]+/[0-9a-f]{20}[.]zip(,[a-z0-9-]+/[0-9a-f]{20}[.]zip)*$'
        and cardinality(download_paths) = jsonb_array_length(jsonb_path_query_array(items, '$[*] ? (@.variant == "digital")'))
        and (
          (kind = 'digital' and zone = 'digital' and cardinality(download_paths) = jsonb_array_length(items))
          or (kind = 'physical' and zone <> 'digital' and cardinality(download_paths) < jsonb_array_length(items))
        )
    )
  );
revoke all (download_paths) on public.shop_orders from public, anon, authenticated;

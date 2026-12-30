ALTER TABLE items ADD CONSTRAINT item_required_fields CHECK (
  data ?& ARRAY['id','type','name','quantity','unitAmount','originalAmount','status','installments','payments','adjustments','refunds']
  AND data->>'type' IN ('service','product')
  AND data->>'status' IN ('active','cancelled')
  AND jsonb_typeof(data->'name')='string'
  AND jsonb_typeof(data->'originalAmount')='number'
  AND (data->>'originalAmount')::numeric>=0
  AND (data->>'originalAmount')::numeric=trunc((data->>'originalAmount')::numeric)
  AND (data->>'unitAmount')::numeric=trunc((data->>'unitAmount')::numeric)
);

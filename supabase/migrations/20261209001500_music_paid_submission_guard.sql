-- Require a verified, price-matched Music submission order before editorial review.
-- This database guard prevents clients from bypassing the payment requirement via REST.

create or replace function public.guard_rp_music_project_updates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_user_id uuid;
  v_product_key text;
  v_product record;
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  if public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']) then
    return new;
  end if;

  if old.status not in ('draft','needs_changes')
     or new.status not in (old.status,'submitted') then
    raise exception 'Artists may only edit drafts or submit a completed project for review';
  end if;

  if new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewer_notes is distinct from old.reviewer_notes
     or new.published_release_id is distinct from old.published_release_id then
    raise exception 'Review and publication fields are staff-controlled';
  end if;

  if new.music_account_id is distinct from old.music_account_id then
    raise exception 'A music project cannot be transferred to another account';
  end if;

  if new.status = 'submitted' and old.status <> 'submitted' then
    select a.user_id
      into v_owner_user_id
      from public.rp_music_accounts a
     where a.id = new.music_account_id;

    if v_owner_user_id is null or v_owner_user_id <> auth.uid() then
      raise exception 'A verified artist account is required to submit this release';
    end if;

    v_product_key := case new.project_type
      when 'single' then 'single_submission'
      when 'ep' then 'ep_submission'
      when 'album' then 'album_submission'
      else null
    end;

    if v_product_key is null then
      raise exception 'This Music submission type is not supported';
    end if;

    select p.product_key, p.price_minor, p.currency, p.active
      into v_product
      from public.rp_music_submission_products p
     where p.product_key = v_product_key;

    if not found or v_product.active is distinct from true or v_product.price_minor is null then
      raise exception 'Music submission pricing is not yet available';
    end if;

    if not exists (
      select 1
        from public.rp_music_checkout_orders o
       where o.user_id = v_owner_user_id
         and o.project_id = new.id
         and o.product_key = v_product_key
         and o.provider in ('flutterwave','paypal')
         and o.status = 'completed'
         and o.verified_at is not null
         and o.amount_minor = v_product.price_minor
         and upper(trim(o.currency)) = upper(trim(v_product.currency))
    ) then
      raise exception 'A verified payment is required before submitting this release';
    end if;
  end if;

  return new;
end;
$$;

-- Owner 16/12/2026: materials carry "Hàng hóa / Dịch vụ" (item_kind). Old and new materials default to goods; catalog.manage
-- changes it through the catalog command (expected value checked); anything else is refused; stock is untouched.
insert into public.units_of_measure(id, code, name, symbol) values ('7f500000-0000-4000-8000-000000000001', 'nt_chuyen50', 'Chuyến thử 50', 'chuyến');
insert into public.material_groups(id, code, name) values ('7f500000-0000-4000-8000-000000000002', 'NT_G50', 'Nhóm thử 50');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f500000-0000-4000-8000-000000000010', '7f500000-0000-4000-8000-000000000002', 'NT_MAYXUC', 'Máy xúc thử', '7f500000-0000-4000-8000-000000000001');

do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  material constant uuid := '7f500000-0000-4000-8000-000000000010';
  failed text;
begin
  assert (select item_kind from public.materials where id = material) = 'GOODS', 'a material is goods unless changed';
  assert not exists(select 1 from public.materials where item_kind is distinct from 'GOODS'), 'every existing material starts as goods';

  -- A reader cannot change it.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  failed := null;
  begin
    perform public.save_catalog_record('materials', material, branch, '{"item_kind":"SERVICE"}', '{"item_kind":"GOODS"}',
      'Đổi thành dịch vụ', '7f500000-0000-4000-8000-0000000000a1');
  exception when others then failed := sqlstate; end;
  assert failed = '42501', format('reader must not change the kind, got %s', failed);

  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  -- A stale expected value is refused.
  failed := null;
  begin
    perform public.save_catalog_record('materials', material, branch, '{"item_kind":"GOODS"}', '{"item_kind":"SERVICE"}',
      'Đổi loại', '7f500000-0000-4000-8000-0000000000a2');
  exception when others then failed := sqlstate; end;
  assert failed = 'PT409', format('stale kind must be refused, got %s', failed);

  perform public.save_catalog_record('materials', material, branch, '{"item_kind":"SERVICE"}', '{"item_kind":"GOODS"}',
    'Đổi thành dịch vụ', '7f500000-0000-4000-8000-0000000000a3');
  assert (select item_kind from public.materials where id = material) = 'SERVICE', 'catalog.manage changes goods to service';

  -- Only the two kinds exist.
  failed := null;
  begin
    perform public.save_catalog_record('materials', material, branch, '{"item_kind":"KHAC"}', '{"item_kind":"SERVICE"}',
      'Đổi loại sai', '7f500000-0000-4000-8000-0000000000a4');
  exception when others then failed := sqlstate; end;
  assert failed = '23514', format('unknown kind must be refused, got %s', failed);
  perform pg_temp.act_as_admin();
end $test$;

-- Import des contenus actuels du site (généré par scripts/import-content.mjs). Idempotent.

begin;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid, 'news', 'field', 'published', 'initiative-retour-dans-les-quartiers-a-nazon', now(), '2025-01-01', 0)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid, 'fr', 'Initiative Retour dans les quartiers à Nazon', 'SKL a mis en œuvre une initiative de terrain pour accompagner les familles et soutenir la reprise communautaire.', '2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid, 'ht', 'Inisyativ Retounen nan katye yo nan Nazon', 'SKL mete ann aplikasyon yon inisyativ teren pou akonpaye fanmi yo epi soutni relans kominote a.', '2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid, 'en', 'Return to the Neighborhoods initiative in Nazon', 'SKL implemented a field initiative to accompany families and support community recovery.', '2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:initiative-retour-dans-les-quartiers-a-nazon')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid, 'news', 'advocacy', 'published', 'appui-aux-residents-menaces-de-demolition', now(), null, 1)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid, 'fr', 'Appui aux résidents menacés de démolition', 'Assistance juridique et plaidoyer pour les résidents de Tabarre affectés par des mesures de démolition près de l''Ambassade des États-Unis.', 'Tabarre', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid, 'ht', 'Apui pou rezidan ki menase ak demolisyon', 'Asistans legal ak pledwaye pou rezidan Taba ki afekte pa mezi demolisyon pre Anbasad Etazini.', 'Tabarre', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid, 'en', 'Support for residents affected by demolition measures', 'Legal assistance and advocacy for Tabarre residents affected by demolition measures near the U.S. Embassy.', 'Tabarre', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:appui-aux-residents-menaces-de-demolition')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid, 'news', 'network', 'published', 'contribution-aux-plateformes-pohdh-garr-et-ecc', now(), null, 2)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid, 'fr', 'Contribution aux plateformes POHDH, GARR et ECC', 'SKL contribue au développement et au renforcement du mouvement haïtien des droits humains.', 'Réseaux', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid, 'ht', 'Kontribisyon nan platfòm POHDH, GARR ak ECC', 'SKL kontribye nan devlopman ak ranfòsman mouvman ayisyen pou dwa moun.', 'Rezo', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid, 'en', 'Contribution to POHDH, GARR and ECC networks', 'SKL contributes to the development and strengthening of Haiti''s human rights movement.', 'Networks', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:contribution-aux-plateformes-pohdh-garr-et-ecc')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid, 'news', 'advocacy', 'published', 'suivi-des-prisons-et-lieux-de-detention', now(), null, 3)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid, 'fr', 'Suivi des prisons et lieux de détention', 'Missions de monitoring et plaidoyer pour les personnes privées de liberté.', 'Justice', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid, 'ht', 'Siveyans prizon ak kote detansyon', 'Misyon siveyans ak pledwaye pou moun ki prive libète yo.', 'Jistis', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid, 'en', 'Monitoring prisons and detention facilities', 'Monitoring missions and advocacy for persons deprived of liberty.', 'Justice', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:suivi-des-prisons-et-lieux-de-detention')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid, 'news', 'field', 'published', 'programmes-communautaires-eau-et-assainissement', now(), null, 4)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid, 'fr', 'Programmes communautaires eau et assainissement', 'Programmes communautaires pour améliorer l''accès à l''eau potable et à l''assainissement.', 'Eau', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid, 'ht', 'Pwogram kominotè dlo ak asenisman', 'Pwogram kominotè pou amelyore aksè ak dlo potab ak asenisman.', 'Dlo', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid, 'en', 'Community water and sanitation programs', 'Community-based programs to improve access to safe drinking water and sanitation.', 'Water', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:news:programmes-communautaires-eau-et-assainissement')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/note-information-caricom-2026.pdf')::uuid, 'document', 'site', 'assets/docs/note-information-caricom-2026.pdf', 'application/pdf', 657961, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:note-information-caricom-2026')::uuid, 'publication', 'press', 'published', 'note-information-caricom-2026', now(), '2026-09-06', 0)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:note-information-caricom-2026')::uuid, 'fr', 'SKL présente ses préoccupations à la CARICOM', 'Note d''information sur la crise sécuritaire, les droits humains, la transition politique et les conditions électorales.', '6 septembre 2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:note-information-caricom-2026')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:note-information-caricom-2026')::uuid, 'ht', 'SKL prezante enkyetid li bay CARICOM', 'Nòt enfòmasyon sou kriz sekirite a, dwa moun, tranzisyon politik la ak kondisyon elektoral yo.', '6 septanm 2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:note-information-caricom-2026')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:note-information-caricom-2026')::uuid, 'en', 'SKL presents its concerns to CARICOM', 'Information note on the security crisis, human rights, the political transition and electoral conditions.', 'September 6, 2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:note-information-caricom-2026')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:note-information-caricom-2026')::uuid, m.id, '2026-09-06', 2
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/note-information-caricom-2026.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:note-information-caricom-2026')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/lettre-commissaire-gouvernement-kenscoff-2026.pdf')::uuid, 'document', 'site', 'assets/docs/lettre-commissaire-gouvernement-kenscoff-2026.pdf', 'application/pdf', 828449, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid, 'publication', 'correspondence', 'published', 'lettre-commissaire-gouvernement-kenscoff-2026', now(), '2026-08-31', 1)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid, 'fr', 'Lettre au Commissaire du Gouvernement sur les détenus de Kenscoff', 'Demande de transfert de douze prévenus vers un centre carcéral sécurisé afin de protéger leur intégrité physique.', '31 août 2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid, 'ht', 'Lèt bay Komisè Gouvènman an sou prizonye Kenscoff yo', 'Demann pou transfere douz moun ki nan detansyon nan yon prizon ki an sekirite pou pwoteje entegrite fizik yo.', '31 out 2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid, 'en', 'Letter to the Government Commissioner on Kenscoff detainees', 'Request to transfer twelve detainees to a secure prison facility to protect their physical integrity.', 'August 31, 2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid, m.id, '2026-08-31', 2
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/lettre-commissaire-gouvernement-kenscoff-2026.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:lettre-commissaire-gouvernement-kenscoff-2026')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/analyse-decret-electoral-2025-complete.pdf')::uuid, 'document', 'site', 'assets/docs/analyse-decret-electoral-2025-complete.pdf', 'application/pdf', 419340, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid, 'publication', 'analysis', 'published', 'analyse-decret-electoral-2025-complete', now(), '2025-11-01', 2)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid, 'fr', 'Analyse critique du projet de décret électoral 2025', 'Étude juridique détaillée des dispositions du projet du CEP, accompagnée de recommandations pour des élections crédibles.', 'Novembre 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid, 'ht', 'Analiz kritik pwojè dekrè elektoral 2025 la', 'Etid legal detaye sou dispozisyon pwojè CEP a, ak rekòmandasyon pou eleksyon ki kredib.', 'Novanm 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid, 'en', 'Critical analysis of the 2025 draft electoral decree', 'Detailed legal review of the CEP draft provisions, with recommendations for credible elections.', 'November 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid, m.id, '2025-11-01', 17
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/analyse-decret-electoral-2025-complete.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-complete')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/analyse-decret-electoral-2025-synthese.pdf')::uuid, 'document', 'site', 'assets/docs/analyse-decret-electoral-2025-synthese.pdf', 'application/pdf', 205927, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid, 'publication', 'analysis', 'published', 'analyse-decret-electoral-2025-synthese', now(), '2025-11-01', 3)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid, 'fr', 'Projet de décret électoral 2025 - Synthèse de l''analyse', 'Version synthétique des principales lacunes relevées et des recommandations adressées au CEP.', 'Novembre 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid, 'ht', 'Pwojè dekrè elektoral 2025 - Rezime analiz la', 'Vèsyon rezime prensipal feblès yo ak rekòmandasyon ki adrese bay CEP a.', 'Novanm 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid, 'en', '2025 draft electoral decree - Analysis summary', 'Condensed version of the main shortcomings identified and recommendations addressed to the CEP.', 'November 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid, m.id, '2025-11-01', 4
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/analyse-decret-electoral-2025-synthese.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:analyse-decret-electoral-2025-synthese')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/plaidoyer-parents-ecoliers-2025.pdf')::uuid, 'document', 'site', 'assets/docs/plaidoyer-parents-ecoliers-2025.pdf', 'application/pdf', 329979, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid, 'publication', 'advocacy', 'published', 'plaidoyer-parents-ecoliers-2025', now(), '2025-09-29', 4)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid, 'fr', 'Plaidoyer en faveur des parents d''écoliers haïtiens', 'Appel à réguler les frais scolaires, protéger le droit à l''éducation et soutenir les enfants déscolarisés par la violence.', '29 septembre 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid, 'ht', 'Pledwaye an favè paran elèv ayisyen yo', 'Apèl pou kontwole frè lekòl yo, pwoteje dwa pou edikasyon epi soutni timoun vyolans mete deyò lekòl.', '29 septanm 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid, 'en', 'Advocacy for Haitian schoolchildren''s parents', 'Call to regulate school fees, protect the right to education and support children forced out of school by violence.', 'September 29, 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid, m.id, '2025-09-29', 3
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/plaidoyer-parents-ecoliers-2025.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-parents-ecoliers-2025')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/analyse-conjoncture-juillet-2025.pdf')::uuid, 'document', 'site', 'assets/docs/analyse-conjoncture-juillet-2025.pdf', 'application/pdf', 378218, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid, 'publication', 'analysis', 'published', 'analyse-conjoncture-juillet-2025', now(), '2025-07-01', 5)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid, 'fr', 'Crise nationale et péril démocratique', 'Analyse de conjoncture sur la crise nationale, l''influence des élites économiques et les risques pesant sur la transition.', 'Juillet 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid, 'ht', 'Kriz nasyonal ak danje pou demokrasi', 'Analiz konjonkti sou kriz nasyonal la, enfliyans elit ekonomik yo ak risk ki peze sou tranzisyon an.', 'Jiyè 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid, 'en', 'National crisis and democratic peril', 'Situation analysis of the national crisis, the influence of economic elites and risks facing the transition.', 'July 2025', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid, m.id, '2025-07-01', 12
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/analyse-conjoncture-juillet-2025.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:analyse-conjoncture-juillet-2025')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/note-droits-humains-decembre-2024.pdf')::uuid, 'document', 'site', 'assets/docs/note-droits-humains-decembre-2024.pdf', 'application/pdf', 1093827, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:note-droits-humains-decembre-2024')::uuid, 'publication', 'press', 'published', 'note-droits-humains-decembre-2024', now(), '2024-12-10', 6)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:note-droits-humains-decembre-2024')::uuid, 'fr', 'Protection des droits humains : un appel à l''espoir et à la dignité', 'Note publiée à l''occasion de la Journée internationale des droits humains sur la sécurité, la gouvernance et la désinformation.', '10 décembre 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:note-droits-humains-decembre-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:note-droits-humains-decembre-2024')::uuid, 'ht', 'Pwoteksyon dwa moun: yon apèl pou espwa ak diyite', 'Nòt pou Jounen entènasyonal dwa moun sou sekirite, gouvènans ak dezenfòmasyon.', '10 desanm 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:note-droits-humains-decembre-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:note-droits-humains-decembre-2024')::uuid, 'en', 'Protecting human rights: a call for hope and dignity', 'Human Rights Day note addressing security, governance and disinformation.', 'December 10, 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:note-droits-humains-decembre-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:note-droits-humains-decembre-2024')::uuid, m.id, '2024-12-10', 3
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/note-droits-humains-decembre-2024.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:note-droits-humains-decembre-2024')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/lettre-cspj-detention-mineurs-2024.pdf')::uuid, 'document', 'site', 'assets/docs/lettre-cspj-detention-mineurs-2024.pdf', 'application/pdf', 155371, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid, 'publication', 'correspondence', 'published', 'lettre-cspj-detention-mineurs-2024', now(), '2024-06-24', 7)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid, 'fr', 'Lettre au CSPJ sur la détention prolongée de mineurs', 'Demande de rencontre concernant les conditions de détention au CERMICOL et les mineurs jamais auditionnés par un juge.', '24 juin 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid, 'ht', 'Lèt bay CSPJ sou detansyon pwolonje timoun yo', 'Demann rankont sou kondisyon detansyon nan CERMICOL ak timoun yon jij pa janm tande yo.', '24 jen 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid, 'en', 'Letter to the CSPJ on the prolonged detention of minors', 'Meeting request concerning detention conditions at CERMICOL and minors who have never appeared before a judge.', 'June 24, 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid, m.id, '2024-06-24', 2
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/lettre-cspj-detention-mineurs-2024.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:lettre-cspj-detention-mineurs-2024')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/position-gouvernance-ariel-henry-2024.pdf')::uuid, 'document', 'site', 'assets/docs/position-gouvernance-ariel-henry-2024.pdf', 'application/pdf', 551095, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid, 'publication', 'analysis', 'published', 'position-gouvernance-ariel-henry-2024', now(), '2024-02-19', 8)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid, 'fr', 'Position de SKL sur la gouvernance d''Ariel Henry', 'Analyse critique de la gouvernance, de la crise sécuritaire, du processus électoral et du rôle de la communauté internationale.', '19 février 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid, 'ht', 'Pozisyon SKL sou gouvènans Ariel Henry', 'Analiz kritik sou gouvènans, kriz sekirite a, pwosesis elektoral la ak wòl kominote entènasyonal la.', '19 fevriye 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid, 'en', 'SKL''s position on Ariel Henry''s governance', 'Critical analysis of governance, the security crisis, the electoral process and the role of the international community.', 'February 19, 2024', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid, m.id, '2024-02-19', 5
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/position-gouvernance-ariel-henry-2024.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:position-gouvernance-ariel-henry-2024')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/analyse-dialogues-interhaitiens-2023.pdf')::uuid, 'document', 'site', 'assets/docs/analyse-dialogues-interhaitiens-2023.pdf', 'application/pdf', 827985, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid, 'publication', 'analysis', 'published', 'analyse-dialogues-interhaitiens-2023', now(), '2023-11-07', 9)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid, 'fr', 'Analyse des pratiques de dialogue interhaïtien depuis 1986', 'Lecture historique et politique des dialogues entre acteurs politiques et représentants de la société civile après 1986.', '7 novembre 2023', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid, 'ht', 'Analiz pratik dyalòg ant Ayisyen depi 1986', 'Lekti istorik ak politik dyalòg ant aktè politik ak reprezantan sosyete sivil apre 1986.', '7 novanm 2023', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid, 'en', 'Analysis of inter-Haitian dialogue practices since 1986', 'Historical and political review of dialogue among political actors and civil society representatives after 1986.', 'November 7, 2023', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid, m.id, '2023-11-07', 11
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/analyse-dialogues-interhaitiens-2023.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:analyse-dialogues-interhaitiens-2023')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/analyse-sanctions-canada-2023.pdf')::uuid, 'document', 'site', 'assets/docs/analyse-sanctions-canada-2023.pdf', 'application/pdf', 582784, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:analyse-sanctions-canada-2023')::uuid, 'publication', 'analysis', 'published', 'analyse-sanctions-canada-2023', now(), '2023-06-20', 10)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-sanctions-canada-2023')::uuid, 'fr', 'Position de SKL sur les sanctions internationales', 'Commentaires sur les sanctions visant des responsables politiques et économiques haïtiens et sur la lutte contre l''impunité.', '20 juin 2023', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-sanctions-canada-2023')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-sanctions-canada-2023')::uuid, 'ht', 'Pozisyon SKL sou sanksyon entènasyonal yo', 'Kòmantè sou sanksyon kont responsab politik ak ekonomik ayisyen ak sou lit kont enpinite.', '20 jen 2023', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-sanctions-canada-2023')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:analyse-sanctions-canada-2023')::uuid, 'en', 'SKL''s position on international sanctions', 'Comments on sanctions targeting Haitian political and economic figures and the fight against impunity.', 'June 20, 2023', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:analyse-sanctions-canada-2023')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:analyse-sanctions-canada-2023')::uuid, m.id, '2023-06-20', 8
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/analyse-sanctions-canada-2023.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:analyse-sanctions-canada-2023')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/rapport-crise-carburant-haiti.pdf')::uuid, 'document', 'site', 'assets/docs/rapport-crise-carburant-haiti.pdf', 'application/pdf', 978249, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:rapport-crise-carburant-haiti')::uuid, 'publication', 'report', 'published', 'rapport-crise-carburant-haiti', now(), null, 11)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:rapport-crise-carburant-haiti')::uuid, 'fr', 'Crise du carburant en Haïti', 'Rapport thématique sur la corruption, la gouvernance du secteur pétrolier et les conséquences sociales de la pénurie.', 'Sans date', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:rapport-crise-carburant-haiti')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:rapport-crise-carburant-haiti')::uuid, 'ht', 'Kriz gaz ann Ayiti', 'Rapò tematik sou koripsyon, gouvènans sektè petwòl la ak konsekans sosyal rate gaz la.', 'San dat', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:rapport-crise-carburant-haiti')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:rapport-crise-carburant-haiti')::uuid, 'en', 'Haiti''s fuel crisis', 'Thematic report on corruption, petroleum-sector governance and the social consequences of fuel shortages.', 'Undated', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:rapport-crise-carburant-haiti')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:rapport-crise-carburant-haiti')::uuid, m.id, null, 14
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/rapport-crise-carburant-haiti.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:rapport-crise-carburant-haiti')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/plaidoyer-cooperation-haiti-etats-unis-trafic-armes.pdf')::uuid, 'document', 'site', 'assets/docs/plaidoyer-cooperation-haiti-etats-unis-trafic-armes.pdf', 'application/pdf', 237048, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid, 'publication', 'advocacy', 'published', 'plaidoyer-cooperation-haiti-etats-unis-trafic-armes', now(), null, 12)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid, 'fr', 'Coopération Haïti-États-Unis contre le trafic d''armes', 'Intervention du Révérend Père Gardy Maisonneuve à Miami en faveur d''un contrôle renforcé du trafic d''armes et de munitions.', 'Sans date', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid, 'ht', 'Koperasyon Ayiti-Etazini kont trafik zam', 'Entèvansyon Reveran Pè Gardy Maisonneuve nan Miami pou ranfòse kontwòl trafik zam ak minisyon.', 'San dat', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid, 'en', 'Haiti-U.S. cooperation against arms trafficking', 'Rev. Father Gardy Maisonneuve''s Miami address calling for stronger controls on arms and ammunition trafficking.', 'Undated', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid, m.id, null, 1
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/plaidoyer-cooperation-haiti-etats-unis-trafic-armes.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:plaidoyer-cooperation-haiti-etats-unis-trafic-armes')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/brochure-officielle-skl.pdf')::uuid, 'document', 'site', 'assets/docs/brochure-officielle-skl.pdf', 'application/pdf', 1852030, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:brochure-officielle-skl')::uuid, 'publication', 'institutional', 'published', 'brochure-officielle-skl', now(), '2026-01-01', 13)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:brochure-officielle-skl')::uuid, 'fr', 'Brochure officielle SKL', 'Mission, vision, domaines d''intervention, priorités et contacts institutionnels.', '2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:brochure-officielle-skl')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:brochure-officielle-skl')::uuid, 'ht', 'Brochi ofisyel SKL', 'Misyon, vizyon, domèn entèvansyon, priyorite ak kontak enstitisyonèl.', '2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:brochure-officielle-skl')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:brochure-officielle-skl')::uuid, 'en', 'Official SKL brochure', 'Mission, vision, areas of intervention, priorities and institutional contacts.', '2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:brochure-officielle-skl')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:brochure-officielle-skl')::uuid, m.id, '2026-01-01', 9
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/brochure-officielle-skl.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:brochure-officielle-skl')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:doc:assets/docs/fact-sheet-skl.pdf')::uuid, 'document', 'site', 'assets/docs/fact-sheet-skl.pdf', 'application/pdf', 198499, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.content_items (id, kind, category, status, slug, published_at, sort_date, display_order)
values (md5('skl:pub:fact-sheet-skl')::uuid, 'publication', 'institutional', 'published', 'fact-sheet-skl', now(), '2026-01-01', 14)
on conflict (slug) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:fact-sheet-skl')::uuid, 'fr', 'Fiche institutionnelle - Qui nous sommes', 'Présentation de l''héritage, du positionnement, des objectifs stratégiques et des réalisations.', '2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:fact-sheet-skl')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:fact-sheet-skl')::uuid, 'ht', 'Fèy enfòmasyon - Kiyès nou ye', 'Prezantasyon eritaj, pozisyon, objektif estratejik ak reyalizasyon yo.', '2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:fact-sheet-skl')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.content_translations (content_id, locale, title, summary, date_label, origin)
select md5('skl:pub:fact-sheet-skl')::uuid, 'en', 'Fact sheet - Who we are', 'Overview of legacy, positioning, strategic objectives and achievements.', '2026', 'reviewed'
where exists (select 1 from public.content_items where id = md5('skl:pub:fact-sheet-skl')::uuid)
on conflict (content_id, locale) do nothing;

insert into public.documents (content_id, media_id, document_date, page_count)
select md5('skl:pub:fact-sheet-skl')::uuid, m.id, '2026-01-01', 4
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/docs/fact-sheet-skl.pdf'
  and exists (select 1 from public.content_items where id = md5('skl:pub:fact-sheet-skl')::uuid)
on conflict (content_id) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:gallery:assets/photos-4k/equipe-chantier-urbain.png')::uuid, 'image', 'site', 'assets/photos-4k/equipe-chantier-urbain.png', 'image/png', 0, true, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'fr', 'Équipe communautaire mobilisée sur un chantier urbain', 'Une mobilisation collective au service d''un environnement plus sûr et plus digne.', 'Terrain', 'Agir au plus près des communautés'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/equipe-chantier-urbain.png'
on conflict (media_id, locale) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'ht', 'Ekip kominotè mobilize sou yon chantye nan vil', 'Yon mobilizasyon kolektif pou yon anviwonman ki pi an sekirite epi ki gen plis diyite.', 'Teren', 'Aji toupre kominote yo'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/equipe-chantier-urbain.png'
on conflict (media_id, locale) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'en', 'Community team mobilized on an urban worksite', 'Collective action for a safer and more dignified environment.', 'Field work', 'Working alongside communities'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/equipe-chantier-urbain.png'
on conflict (media_id, locale) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:gallery:assets/photos-4k/nettoyage-rue-tropicale.png')::uuid, 'image', 'site', 'assets/photos-4k/nettoyage-rue-tropicale.png', 'image/png', 0, true, 1)
on conflict (bucket_id, object_path) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'fr', 'Volontaires nettoyant une rue dans un quartier haïtien', 'Des citoyennes et citoyens réunis autour d''une action concrète de proximité.', 'Participation', 'Transformer l''espace commun'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/nettoyage-rue-tropicale.png'
on conflict (media_id, locale) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'ht', 'Volontè k ap netwaye yon lari nan yon katye ayisyen', 'Sitwayèn ak sitwayen reyini pou yon aksyon konkrè nan katye a.', 'Patisipasyon', 'Transfòme espas kominotè a'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/nettoyage-rue-tropicale.png'
on conflict (media_id, locale) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'en', 'Volunteers cleaning a street in a Haitian neighborhood', 'Residents united around practical neighborhood action.', 'Participation', 'Transforming shared spaces'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/nettoyage-rue-tropicale.png'
on conflict (media_id, locale) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:gallery:assets/photos-4k/operation-nettoyage-soleil.png')::uuid, 'image', 'site', 'assets/photos-4k/operation-nettoyage-soleil.png', 'image/png', 0, true, 2)
on conflict (bucket_id, object_path) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'fr', 'Opération communautaire coordonnée avec des acteurs locaux', 'Communautés et acteurs locaux coordonnent leurs efforts pour répondre aux besoins du terrain.', 'Coordination', 'Coordonner les forces locales'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/operation-nettoyage-soleil.png'
on conflict (media_id, locale) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'ht', 'Operasyon kominotè ki kowòdone ak aktè lokal yo', 'Kominote ak aktè lokal yo mete efò yo ansanm pou reponn ak bezwen teren an.', 'Kowòdinasyon', 'Kowòdone fòs lokal yo'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/operation-nettoyage-soleil.png'
on conflict (media_id, locale) do nothing;

insert into public.media_translations (media_id, locale, alt_text, caption, label, title)
select m.id, 'en', 'Community operation coordinated with local stakeholders', 'Communities and local stakeholders coordinate their efforts to address needs on the ground.', 'Coordination', 'Coordinating local efforts'
from public.media_assets m where m.bucket_id = 'site' and m.object_path = 'assets/photos-4k/operation-nettoyage-soleil.png'
on conflict (media_id, locale) do nothing;

insert into public.media_assets (id, kind, bucket_id, object_path, mime_type, file_size, in_gallery, display_order)
values (md5('skl:media:team:assets/gardy-maisonneuve.webp')::uuid, 'image', 'site', 'assets/gardy-maisonneuve.webp', 'image/webp', 0, false, 0)
on conflict (bucket_id, object_path) do nothing;

insert into public.team_members (id, slug, full_name, initials, photo_id, display_order, is_published)
values (md5('skl:team:rev-pere-gardy-maisonneuve')::uuid, 'rev-pere-gardy-maisonneuve', 'Rév. Père Gardy Maisonneuve', 'GM',
  (select id from public.media_assets where bucket_id = 'site' and object_path = 'assets/gardy-maisonneuve.webp'), 0, true)
on conflict (slug) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:rev-pere-gardy-maisonneuve')::uuid, 'fr', 'Directeur Exécutif', 'Formé à l’Université Pontificale Salésienne en Italie, le Rév. Père Gardy Maisonneuve est spécialiste des droits humains, de l’éthique et de la morale. Professeur de morale médicale et de déontologie, il a également enseigné la philosophie, la méthodologie et la catéchèse. Son parcours réunit enseignement, engagement social et responsabilités institutionnelles dans les secteurs de l’éducation, de la santé et de la société civile.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:rev-pere-gardy-maisonneuve')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:rev-pere-gardy-maisonneuve')::uuid, 'ht', 'Direktè Egzekitif', 'Reveran Pè Gardy Maisonneuve te resevwa fòmasyon nan Inivèsite Pontifikal Salezyèn nan peyi Itali. Li espesyalize nan dwa moun, etik ak moral. Li anseye moral medikal ak deontoloji, epi li te anseye filozofi, metodoloji ak katechèz. Eksperyans li reyini ansèyman, angajman sosyal ak responsablite enstitisyonèl nan edikasyon, sante ak sosyete sivil.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:rev-pere-gardy-maisonneuve')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:rev-pere-gardy-maisonneuve')::uuid, 'en', 'Executive Director', 'Educated at the Pontifical Salesian University in Italy, Rev. Father Gardy Maisonneuve specializes in human rights, ethics and moral philosophy. A professor of medical ethics and professional conduct, he has also taught philosophy, methodology and catechesis. His career combines teaching, social engagement and institutional responsibilities across education, health and civil society.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:rev-pere-gardy-maisonneuve')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_members (id, slug, full_name, initials, photo_id, display_order, is_published)
values (md5('skl:team:sebastien-estinvil')::uuid, 'sebastien-estinvil', 'Sébastien Estinvil', 'SE',
  null, 1, true)
on conflict (slug) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:sebastien-estinvil')::uuid, 'fr', 'Secrétaire Général', 'Juriste diplômé de la Faculté de Droit et des Sciences Économiques de l’Université d’État d’Haïti, Sébastien Estinvil travaille également dans les relations publiques. Secrétaire Général de SKL depuis 2020 et Conseiller spécial du Directeur Exécutif, il contribue à la gestion administrative, à l’élaboration de projets, aux relations avec les partenaires et à l’orientation stratégique de l’institution.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:sebastien-estinvil')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:sebastien-estinvil')::uuid, 'ht', 'Sekretè Jeneral', 'Sébastien Estinvil se yon jiris ki diplome nan Fakilte Dwa ak Syans Ekonomik Inivèsite Leta Ayiti. Li travay tou nan relasyon piblik. Depi 2020, li se Sekretè Jeneral SKL ak Konseye espesyal Direktè Egzekitif la. Li patisipe nan jesyon administratif, preparasyon pwojè, relasyon ak patnè yo ak oryantasyon estratejik enstitisyon an.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:sebastien-estinvil')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:sebastien-estinvil')::uuid, 'en', 'Secretary General', 'A legal professional trained at the Faculty of Law and Economics of the State University of Haiti, Sébastien Estinvil also works in public relations. SKL’s Secretary General since 2020 and Special Adviser to the Executive Director, he contributes to administration, project development, partner relations and the institution’s strategic direction.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:sebastien-estinvil')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_members (id, slug, full_name, initials, photo_id, display_order, is_published)
values (md5('skl:team:evens-cherfrere')::uuid, 'evens-cherfrere', 'Evens Chérfrère', 'EC',
  null, 2, true)
on conflict (slug) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:evens-cherfrere')::uuid, 'fr', 'Gestionnaire et comptable', 'Manager et comptable de profession, Evens Chérfrère a notamment administré des bureaux régionaux de l’OAVCT. Également spécialisé dans l’organisation et la planification d’événements, il met son expérience en gestion administrative et financière au service du fonctionnement et du développement de SKL.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:evens-cherfrere')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:evens-cherfrere')::uuid, 'ht', 'Jesyonè ak kontab', 'Evens Chérfrère se yon manadjè ak kontab pwofesyonèl ki te administre biwo rejyonal OAVCT. Li espesyalize tou nan òganizasyon ak planifikasyon evènman. Li mete eksperyans li nan jesyon administratif ak finansye nan sèvis fonksyònman ak devlopman SKL.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:evens-cherfrere')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:evens-cherfrere')::uuid, 'en', 'Manager and Accountant', 'A professional manager and accountant, Evens Chérfrère previously administered regional OAVCT offices. He also specializes in event organization and planning, bringing administrative and financial management experience to SKL’s operations and development.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:evens-cherfrere')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_members (id, slug, full_name, initials, photo_id, display_order, is_published)
values (md5('skl:team:johnassen-g-milien')::uuid, 'johnassen-g-milien', 'Johnassen G. Milien', 'JM',
  null, 3, true)
on conflict (slug) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:johnassen-g-milien')::uuid, 'fr', 'Membre du Directoire', 'Diplômé en gestion des affaires et licencié en travail social de la Faculté des Sciences Humaines de l’Université d’État d’Haïti, Johnassen G. Milien poursuit une maîtrise en anthropologie sociale. Engagé dans la défense des droits humains, il contribue aux actions de SKL en faveur des droits fondamentaux et de la justice sociale.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:johnassen-g-milien')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:johnassen-g-milien')::uuid, 'ht', 'Manm Direksyon an', 'Johnassen G. Milien diplome nan jesyon biznis epi li gen yon lisans nan travay sosyal nan Fakilte Syans Imèn Inivèsite Leta Ayiti. Li kontinye yon metriz nan antwopoloji sosyal. Angajman li nan dwa moun pèmèt li kontribye nan aksyon SKL pou dwa fondamantal ak jistis sosyal.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:johnassen-g-milien')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:johnassen-g-milien')::uuid, 'en', 'Executive Board Member', 'A graduate in business management with a degree in social work from the Faculty of Human Sciences of the State University of Haiti, Johnassen G. Milien is pursuing a master’s degree in social anthropology. His human rights commitment supports SKL’s work for fundamental rights and social justice.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:johnassen-g-milien')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_members (id, slug, full_name, initials, photo_id, display_order, is_published)
values (md5('skl:team:angly-ferand')::uuid, 'angly-ferand', 'Angly Ferand', 'AF',
  null, 4, true)
on conflict (slug) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:angly-ferand')::uuid, 'fr', 'Consultant', 'Politologue spécialisé en gestion politique, sécurité publique et intelligence stratégique, Angly Ferand analyse les politiques de sécurité, la communication politique et les dynamiques institutionnelles. Il accompagne des institutions et organisations dans la définition de stratégies adaptées à leur environnement.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:angly-ferand')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:angly-ferand')::uuid, 'ht', 'Konsiltan', 'Angly Ferand se yon politològ ki espesyalize nan jesyon politik, sekirite piblik ak entèlijans estratejik. Li analize politik sekirite, kominikasyon politik ak dinamik enstitisyonèl, epi li akonpaye enstitisyon ak òganizasyon nan devlopman estrateji ki adapte ak anviwònman yo.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:angly-ferand')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.team_member_translations (member_id, locale, role_title, biography, origin)
select md5('skl:team:angly-ferand')::uuid, 'en', 'Consultant', 'A political scientist specializing in political management, public security and strategic intelligence, Angly Ferand analyzes security policy, political communication and institutional dynamics. He advises institutions and organizations on strategies adapted to their operating environment.', 'reviewed'
where exists (select 1 from public.team_members where id = md5('skl:team:angly-ferand')::uuid)
on conflict (member_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:DE')::uuid, 'DE', 'direction',
  (select id from public.team_members where slug = 'rev-pere-gardy-maisonneuve'), 0, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:DE')::uuid, 'fr', 'Direction Exécutive'
where exists (select 1 from public.organization_positions where id = md5('skl:org:DE')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:DE')::uuid, 'ht', 'Direksyon Egzekitif'
where exists (select 1 from public.organization_positions where id = md5('skl:org:DE')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:DE')::uuid, 'en', 'Executive Directorate'
where exists (select 1 from public.organization_positions where id = md5('skl:org:DE')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:SG')::uuid, 'SG', 'secretariat',
  (select id from public.team_members where slug = 'sebastien-estinvil'), 1, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:SG')::uuid, 'fr', 'Secrétariat Général'
where exists (select 1 from public.organization_positions where id = md5('skl:org:SG')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:SG')::uuid, 'ht', 'Sekretarya Jeneral'
where exists (select 1 from public.organization_positions where id = md5('skl:org:SG')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:SG')::uuid, 'en', 'General Secretariat'
where exists (select 1 from public.organization_positions where id = md5('skl:org:SG')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:BF')::uuid, 'BF', 'office',
  null, 2, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BF')::uuid, 'fr', 'Bureau de Formation'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BF')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BF')::uuid, 'ht', 'Biwo Fòmasyon'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BF')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BF')::uuid, 'en', 'Training Office'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BF')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:BAJ')::uuid, 'BAJ', 'office',
  null, 3, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BAJ')::uuid, 'fr', 'Bureau des Affaires Juridiques'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BAJ')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BAJ')::uuid, 'ht', 'Biwo Afè Jiridik'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BAJ')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BAJ')::uuid, 'en', 'Legal Affairs Office'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BAJ')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:BCRP')::uuid, 'BCRP', 'office',
  null, 4, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BCRP')::uuid, 'fr', 'Communication et Relations Publiques'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BCRP')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BCRP')::uuid, 'ht', 'Kominikasyon ak Relasyon Piblik'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BCRP')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BCRP')::uuid, 'en', 'Communications and Public Relations'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BCRP')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:BAF')::uuid, 'BAF', 'office',
  (select id from public.team_members where slug = 'evens-cherfrere'), 5, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BAF')::uuid, 'fr', 'Bureau des Affaires financières'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BAF')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BAF')::uuid, 'ht', 'Biwo Afè Finansye'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BAF')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BAF')::uuid, 'en', 'Financial Affairs Office'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BAF')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:BPP')::uuid, 'BPP', 'office',
  null, 6, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BPP')::uuid, 'fr', 'Bureau des Programmes et Projets'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BPP')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BPP')::uuid, 'ht', 'Biwo Pwogram ak Pwojè'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BPP')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BPP')::uuid, 'en', 'Programs and Projects Office'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BPP')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:BL')::uuid, 'BL', 'office',
  null, 7, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BL')::uuid, 'fr', 'Bureau de Logistique'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BL')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BL')::uuid, 'ht', 'Biwo Lojistik'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BL')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:BL')::uuid, 'en', 'Logistics Office'
where exists (select 1 from public.organization_positions where id = md5('skl:org:BL')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_positions (id, code, tier, holder_id, display_order, is_published)
values (md5('skl:org:CBR')::uuid, 'CBR', 'regional',
  null, 8, true)
on conflict (code) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:CBR')::uuid, 'fr', 'Coordination des Bureaux Régionaux'
where exists (select 1 from public.organization_positions where id = md5('skl:org:CBR')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:CBR')::uuid, 'ht', 'Kowòdinasyon Biwo Rejyonal'
where exists (select 1 from public.organization_positions where id = md5('skl:org:CBR')::uuid)
on conflict (position_id, locale) do nothing;

insert into public.organization_position_translations (position_id, locale, title)
select md5('skl:org:CBR')::uuid, 'en', 'Regional Offices Coordination'
where exists (select 1 from public.organization_positions where id = md5('skl:org:CBR')::uuid)
on conflict (position_id, locale) do nothing;

update public.organization_positions set parent_id = (select id from public.organization_positions where code = 'DE')
where code = 'SG' and parent_id is null;

update public.organization_positions set parent_id = (select id from public.organization_positions where code = 'SG')
where tier in ('office', 'regional') and parent_id is null;

commit;

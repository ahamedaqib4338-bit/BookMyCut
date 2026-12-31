-- Tries to break the access rules as each kind of user, against the sample data.
-- Run it in the Supabase SQL editor. Always ends with an error that carries the results, so every change is rolled back.
do $test$
declare
  c text[]; v text; who text; fails text := ''; n int := 0; passed int := 0;
  d date := (now() at time zone 'Asia/Colombo')::date;
  people jsonb := '{"ann":"a0000000-0000-4000-8000-000000000001","ben":"a0000000-0000-4000-8000-000000000002","sus":"a0000000-0000-4000-8000-000000000003","owner":"a0000000-0000-4000-8000-000000000004","spa":"a0000000-0000-4000-8000-000000000005","admin":"a0000000-0000-4000-8000-000000000006"}';
  k text; id text;
  draft text := '{"slug":"test-salon","name":"Test Salon","tagline":"A test tagline","description":"A long enough test description.","city":"Kandy","area":"Town","address":"1 Test Road","phone":"081 999 0001","email":"t@example.com","ownerName":"Test Owner","ownerEmail":"T@example.com","registrationNo":"PV-1","checks":{"registration":true,"owner":true,"premises":true},"cover":"https://example.com/a.jpg","gallery":[],"theme":"sage","bookingMode":"auto","hours":[{"open":"09:00","close":"17:00","closed":true},{"open":"09:00","close":"17:00","closed":false},{"open":"09:00","close":"17:00","closed":false},{"open":"09:00","close":"17:00","closed":false},{"open":"09:00","close":"17:00","closed":false},{"open":"09:00","close":"17:00","closed":false},{"open":"09:00","close":"17:00","closed":false}],"services":[{"id":"b0000000-0000-4000-8000-000000000001","name":"Cut","description":"","category":"hair","price":1500,"duration":30,"instant":false}],"staff":[{"id":"b0000000-0000-4000-8000-000000000002","name":"Tess","title":"Stylist","days":[1,2,3,4,5,6],"start":"09:00","end":"17:00","serviceIds":["b0000000-0000-4000-8000-000000000001"]}]}';
  tests text[] := array[
    -- who, what, sql, expected value or !error text
    ['anon','sees only live salons','select count(*) from public.salons','8'],
    ['anon','draft menu hidden','select count(*) from public.services','49'],
    ['anon','no private details','select count(*) from public.salon_private','!permission denied'],
    ['anon','no bookings','select count(*) from public.bookings','!permission denied'],
    ['anon','no customers','select count(*) from public.profiles','!permission denied'],
    ['anon','no enquiries','select count(*) from public.enquiries','!permission denied'],
    ['anon','cannot edit a salon','update public.salons set tagline = ''x''','!permission denied'],
    ['anon','can send an enquiry','insert into public.enquiries (salon_name, contact_name, phone, email, city, message) values (''Abc'', ''Def'', ''0771234567'', ''a@b.co'', ''Galle'', ''Hello there everyone'')',''],
    ['anon','cannot pre-accept an enquiry','insert into public.enquiries (salon_name, contact_name, phone, email, city, message, status) values (''Abc'', ''Def'', ''0771234567'', ''a@b.co'', ''Galle'', ''Hello there everyone'', ''accepted'')','!permission denied'],
    ['anon','cannot book','select public.book_appointment($cut, null, $wed, ''10:00'')::text','!permission denied'],
    ['anon','cannot create a salon','select public.save_salon(''{}'')::text','!permission denied'],
    ['ann','books any stylist at the real price','select concat_ws('' '', status, price, fee, staff_name) from public.book_appointment($cut, null, $wed, ''10:00'')','confirmed 4500 50 Dilini Fernando'],
    ['ben','cannot take the same person and time','select status from public.book_appointment($cut, $dilini, $wed, ''10:00'')','!just been taken'],
    ['ben','cannot overlap by half','select status from public.book_appointment($cut, $dilini, $wed, ''10:30'')','!just been taken'],
    ['ben','any stylist finds the next free person','select staff_name from public.book_appointment($cut, null, $wed, ''10:00'')','Kasun Jayawardena'],
    ['ann','refused when everyone is busy','select status from public.book_appointment($cut, null, $wed, ''10:00'')','!just been taken'],
    ['ann','back to back is fine','select staff_name from public.book_appointment($cut, $dilini, $wed, ''11:00'')','Dilini Fernando'],
    ['ann','off the half hour refused','select status from public.book_appointment($cut, null, $wed, ''13:10'')','!just been taken'],
    ['ann','past closing refused','select status from public.book_appointment($cut, null, $wed, ''18:30'')','!just been taken'],
    ['ann','yesterday refused','select status from public.book_appointment($cut, null, $wed::date - 7, ''13:00'')','!just been taken'],
    ['ann','beyond 60 days refused','select status from public.book_appointment($cut, null, $wed::date + 70, ''13:00'')','!just been taken'],
    ['ann','stylist who does not do it refused','select status from public.book_appointment($cut, $ishara, $wed, ''13:00'')','!just been taken'],
    ['ann','needs an inquiry first','select status from public.book_appointment($facial, null, $wed, ''14:00'')','!no longer available'],
    ['anon','cannot send an inquiry','select id from public.send_inquiry($facial, $therapist, $wed, ''14:00'', ''female'', ''Hello there'')','!permission denied'],
    ['sus','suspended customer cannot send one','select id from public.send_inquiry($facial, $therapist, $wed, ''14:00'', ''female'', ''Hello there'')','!suspended'],
    ['ann','needs a message','select id from public.send_inquiry($facial, $therapist, $wed, ''14:00'', ''female'', ''  '')','!short message'],
    ['ann','needs an answer about gender','select id from public.send_inquiry($facial, $therapist, $wed, ''14:00'', null, ''Hello there'')','!female, male'],
    ['ann','cannot ask someone who does not do it','select id from public.send_inquiry($facial, $dilini, $wed, ''14:00'', ''female'', ''Hello there'')','!no longer available'],
    ['ann','cannot ask for a closed time','select id from public.send_inquiry($facial, $therapist, $wed, ''03:00'', ''female'', ''Hello there'')','!just been taken'],
    ['ann','sends an inquiry','select concat_ws('' '', customer_name, gender, start_time) from public.send_inquiry($facial, $therapist, $wed, ''14:00'', ''female'', ''  Hello there  '')','ann female 14:00:00'],
    ['ann','gender is remembered','select gender from public.profiles where id = auth.uid()','female'],
    ['ann','cannot write an inquiry directly','insert into public.inquiries (salon_id) values (null)','!permission denied'],
    ['ann','cannot write a message directly','insert into public.messages (inquiry_id, sender, text) values ($inq, ''salon'', ''Free for you'')','!permission denied'],
    ['ann','cannot mark it accepted','update public.inquiries set price = 1','!permission denied'],
    ['anon','no inquiries','select count(*) from public.inquiries','!permission denied'],
    ['anon','no messages','select count(*) from public.messages','!permission denied'],
    ['ben','cannot see someone else''s inquiry','select (select count(*) from public.inquiries) + (select count(*) from public.messages)','0'],
    ['owner','cannot see another salon''s inquiry','select (select count(*) from public.inquiries) + (select count(*) from public.messages)','0'],
    ['admin','not even an administrator reads chats','select (select count(*) from public.inquiries) + (select count(*) from public.messages)','0'],
    ['spa','reads it, trimmed','select text from public.messages','Hello there'],
    ['spa','sees it is new','select unread_by_salon::text from public.inquiries','true'],
    ['ben','cannot write in someone else''s chat','select public.send_message($inq, ''Hi'')::text','!no longer here'],
    ['owner','cannot write in another salon''s chat','select public.send_message($inq, ''Hi'')::text','!no longer here'],
    ['ben','cannot mark someone else''s read','select public.mark_read($inq)::text',''],
    ['spa','still new','select unread_by_salon::text from public.inquiries','true'],
    ['spa','marks it read','select public.mark_read($inq)::text',''],
    ['spa','replies','select public.send_message($inq, ''Yes, we can'')::text',''],
    ['ann','reply came from the salon and is new','select (select sender from public.messages order by id desc limit 1) || '' '' || unread_by_customer || '' '' || unread_by_salon from public.inquiries','salon true false'],
    ['ann','empty message refused','select public.send_message($inq, '' '')::text','!Write a message'],
    ['ann','cannot accept her own inquiry','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 100)::text','!no longer here'],
    ['owner','cannot accept another salon''s inquiry','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 5000)::text','!no longer here'],
    ['spa','price floor on an offer','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 5)::text','!LKR 100'],
    ['spa','cannot offer a closed time','select public.accept_inquiry($inq, $wed, ''03:00'', 60, 5000)::text','!not free'],
    ['spa','nothing to take back yet','select public.withdraw_offer($inq)::text','!already paid, or the offer'],
    ['spa','accepts','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 5000)::text',''],
    ['spa','cannot accept twice','select public.accept_inquiry($inq, $wed, ''16:00'', 60, 5000)::text','!already accepted'],
    ['spa','cannot say no after accepting','select public.decline_inquiry($inq)::text','!already answered'],
    ['ann','sees the offer','select concat_ws('' '', status, type, price, fee) from public.bookings where id = $annspa','pending request 5000 50'],
    ['ann','note says what was offered','select (text ~ '' said yes: Wed \d+ \w+, 2:00 PM, LKR 5,000$'')::text from public.messages order by id desc limit 1','true'],
    ['anon','an offer holds its time','select jsonb_array_length(public.busy_times(''araliya''))','1'],
    ['ben','cannot ask for a held time','select id from public.send_inquiry($facial, $therapist, $wed, ''14:30'', ''male'', ''Hello there'')','!just been taken'],
    ['spa','cannot fill over an offer','select public.fill_time($therapist, $wed, ''14:00'')','!just taken'],
    ['spa','cannot confirm without payment','select public.set_booking_status($annspa, ''confirmed'')::text','!can''t be changed'],
    ['ben','cannot pay someone else''s offer','select public.pay_offer($annspa)::text','!ended or changed'],
    ['postgres','a day passes','with x as (update public.bookings set created_at = now() - interval ''25 hours'' where id = $annspa returning 1) select count(*) from x','1'],
    ['anon','the time is free again','select jsonb_array_length(public.busy_times(''araliya''))','0'],
    ['ann','too late to pay','select public.pay_offer($annspa)::text','!ended or changed'],
    ['spa','someone else can have the time','select length(public.fill_time($therapist, $wed, ''14:00'')::text)','36'],
    ['ann','the offer ran out','select status from public.bookings where id = $annspa','rejected'],
    ['spa','the old time is gone','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 5000)::text','!not free'],
    ['spa','frees it','with x as (delete from public.blocks returning 1) select count(*) from x','1'],
    ['spa','offers again','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 6000)::text',''],
    ['ann','only the new offer is left','select string_agg(status || '' '' || price, '', '') from public.bookings where type = ''request''','pending 6000'],
    ['spa','takes it back','select public.withdraw_offer($inq)::text',''],
    ['ann','cannot pay a withdrawn offer','select public.pay_offer($annspa)::text','!ended or changed'],
    ['spa','offers the final price','select public.accept_inquiry($inq, $wed, ''14:00'', 60, 5000)::text',''],
    ['sus','suspended customer refused','select status from public.book_appointment($cut, null, $wed, ''14:00'')','!suspended'],
    ['ann','cannot write a booking directly','insert into public.bookings (salon_id) values (null)','!permission denied'],
    ['ann','cannot change a price','update public.bookings set price = 1','!permission denied'],
    ['ann','sees own bookings','select count(*) from public.bookings','3'],
    ['ben','sees only own bookings','select count(*) from public.bookings','1'],
    ['anon','busy times without names','select jsonb_array_length(public.busy_times(''sandali''))','3'],
    ['ben','cannot cancel someone else''s','select public.set_booking_status($annfirst, ''cancelled'')::text','!no longer be changed'],
    ['ann','cannot approve own request','select public.set_booking_status($annspa, ''confirmed'')::text','!can''t be changed'],
    ['ann','edits own profile','with x as (update public.profiles set name = ''Ann B'' where id = auth.uid() returning 1) select count(*) from x','1'],
    ['ann','cannot edit another profile','with x as (update public.profiles set city = ''X'' where id <> auth.uid() returning 1) select count(*) from x','0'],
    ['ann','cannot lift own suspension','update public.profiles set status = ''active''','!permission denied'],
    ['ann','cannot become admin','insert into public.admins (user_id) values (auth.uid())','!permission denied'],
    ['ann','cannot become an owner','insert into public.salon_members select id, auth.uid() from public.salons','!permission denied'],
    ['ann','private details empty','select count(*) from public.salon_private','0'],
    ['ann','cannot create a salon','select public.save_salon(''{}'')::text','!Only administrators'],
    ['owner','sees own salon''s bookings only','select count(*) || '' '' || count(distinct salon_id) from public.bookings','3 1'],
    ['owner','edits tagline','with x as (update public.salons set tagline = ''New line'' where id = $sandali returning 1) select count(*) from x','1'],
    ['owner','cannot rename','update public.salons set name = ''Other'' where id = $sandali','!permission denied'],
    ['owner','cannot change status','update public.salons set status = ''approved''','!permission denied'],
    ['owner','cannot raise own rating','update public.salons set rating = 5','!permission denied'],
    ['owner','cannot empty a live page','update public.salons set description = '''' where id = $sandali','!live_salon_is_complete'],
    ['owner','cannot edit another salon','with x as (update public.salons set tagline = ''Hacked'' where id <> $sandali returning 1) select count(*) from x','0'],
    ['owner','changes own price','with x as (update public.services set price = 5000 where id = $cut returning 1) select count(*) from x','1'],
    ['owner','price floor','update public.services set price = 5 where id = $cut','!LKR 100'],
    ['owner','cannot change another price','with x as (update public.services set price = 500 where id = $facial returning 1) select count(*) from x','0'],
    ['owner','cannot add to another salon','insert into public.services (salon_id, name, category, price, duration) select salon_id, ''Fake'', ''hair'', 500, 30 from public.services where id = $facial','!row-level security'],
    ['owner','cannot borrow another service','insert into public.staff_services values ($sandali, $dilini, $facial)','!foreign key'],
    ['owner','cannot see private checks','select count(*) from public.salon_private','0'],
    ['owner','cannot publish','select public.set_salon_status($sandali, ''suspended'')::text','!Only administrators'],
    ['owner','cannot complete a future visit','select public.set_booking_status($annfirst, ''completed'')::text','!can''t be changed'],
    ['owner','cannot touch another salon''s booking','select public.set_booking_status($annspa, ''confirmed'')::text','!no longer be changed'],
    ['ann','old booking kept its price','select price from public.bookings where id = $annfirst','4500'],
    ['owner','cancels a visit','select public.set_booking_status($annfirst, ''cancelled'')::text',''],
    ['ben','adds a phone number','with x as (update public.profiles set phone = ''0771234567'' where id = auth.uid() returning 1) select count(*) from x','1'],
    ['ben','cancelled time is free again','select concat_ws('' '', staff_name, price) from public.book_appointment($cut, $dilini, $wed, ''10:00'')','Dilini Fernando 5000'],
    ['ben','moves own visit','select public.reschedule_booking((select id from public.bookings where status = ''confirmed'' and staff_name = ''Dilini Fernando''), $wed, ''15:00'')','confirmed'],
    ['ben','cannot move onto a taken time','select public.reschedule_booking((select id from public.bookings where status = ''confirmed'' and staff_name = ''Dilini Fernando''), $wed, ''10:30'')','!just been taken'],
    ['ben','cannot see the salon''s calendar','select count(*) from public.blocks','0'],
    ['anon','cannot see the salon''s calendar either','select count(*) from public.blocks','!permission denied'],
    ['anon','cannot fill time','select public.fill_time($dilini, $wed, ''12:00'')','!permission denied'],
    ['ben','cannot fill time','select public.fill_time($dilini, $wed, ''12:00'')','!can''t change this calendar'],
    ['spa','cannot fill another salon''s time','select public.fill_time($dilini, $wed, ''12:00'')','!can''t change this calendar'],
    ['spa','cannot close another salon','select count(*) from public.close_time(array[$dilini]::uuid[], $wed, null)','!can''t change this calendar'],
    ['owner','cannot write the calendar directly','insert into public.blocks (salon_id) values (null)','!permission denied'],
    ['owner','fills a phone booking','select length(public.fill_time($dilini, $wed, ''12:00'')::text)','36'],
    ['owner','cannot fill it twice','select public.fill_time($dilini, $wed, ''12:00'')','!just taken'],
    ['owner','cannot fill over a visit','select public.fill_time($dilini, $wed, ''11:30'')','!just taken'],
    ['ben','cannot book over a phone booking','select status from public.book_appointment($cut, $dilini, $wed, ''12:00'')','!just been taken'],
    ['ben','cannot move onto a phone booking','select public.reschedule_booking((select id from public.bookings where status = ''confirmed'' and staff_name = ''Dilini Fernando''), $wed, ''12:00'')','!just been taken'],
    ['owner','names it','with x as (update public.blocks set name = ''Nimal'' where kind = ''phone'' returning 1) select count(*) from x','1'],
    ['owner','cannot stretch it directly','update public.blocks set duration = 300','!permission denied'],
    ['spa','cannot remove another salon''s entry','with x as (delete from public.blocks returning 1) select count(*) from x','0'],
    ['owner','adds half an hour','select public.add_half_hour((select id from public.blocks where kind = ''phone''))::text',''],
    ['owner','it is an hour now','select duration from public.blocks where kind = ''phone''','60'],
    ['spa','cannot lengthen another salon''s visit','select public.add_half_hour($annfirst)::text','!no longer in your calendar'],
    ['owner','cannot lengthen into the next customer','select public.add_half_hour((select id from public.bookings where staff_name = ''Dilini Fernando'' and start_time = ''11:00''))::text','!Nimal is at 12:00 PM'],
    ['ben','busy times never say who','select (public.busy_times(''sandali'')::text ~* ''nimal|ann|phone'')::text','false'],
    ['owner','sees the customer''s number','select customer_phone from public.bookings where start_time = ''15:00''','0771234567'],
    ['owner','frees it again','with x as (delete from public.blocks returning 1) select count(*) from x','1'],
    ['owner','closing a day lists who to call','select count(*) from public.close_time(array[$dilini]::uuid[], $wed, null)','2'],
    ['ann','closed day cannot be booked','select status from public.book_appointment($cut, $dilini, $wed, ''16:30'')','!just been taken'],
    ['owner','reopens','with x as (delete from public.blocks where kind = ''closed'' returning 1) select count(*) from x','1'],
    ['owner','cannot close a past day','select count(*) from public.close_time(array[$dilini]::uuid[], $wed::date - 14, null)','!from today on'],
    ['owner','walk-in now','select length(public.walk_in($ishara)::text)','36'],
    ['owner','one walk-in at a time','select public.walk_in($ishara)','!in the chair now'],
    ['owner','clears it','with x as (delete from public.blocks returning 1) select count(*) from x','1'],
    ['owner','closes for an hour','select count(*) from public.close_time(array[$ishara]::uuid[], (now() at time zone ''Asia/Colombo'')::date, 60)','0'],
    ['owner','no walk-in while closed','select public.walk_in($ishara)','!closed now'],
    ['owner','opens again','with x as (delete from public.blocks returning 1) select count(*) from x','1'],
    ['ben','moves back','select public.reschedule_booking((select id from public.bookings where status = ''confirmed'' and staff_name = ''Dilini Fernando''), $wed, ''10:00'')','confirmed'],
    ['ann','pays','select public.pay_offer($annspa)::text',''],
    ['ann','cannot pay twice','select public.pay_offer($annspa)::text','!ended or changed'],
    ['spa','cannot take back a paid visit','select public.withdraw_offer($inq)::text','!already paid'],
    ['spa','sees it was paid','select b.status || '' '' || q.unread_by_salon || '' '' || (select text from public.messages order by id desc limit 1) from public.inquiries q join public.bookings b on b.id = q.booking_id','confirmed true Paid LKR 5,050. The booking is confirmed.'],
    ['ben','asks too','select staff_name <> '''' from public.send_inquiry($facial, $therapist, $wed, ''16:00'', ''private'', ''Hello there'')','true'],
    ['spa','says no','select public.decline_inquiry((select id from public.inquiries where customer_name = ''ben''))::text',''],
    ['ben','sees the answer','select declined || '' '' || (select sender from public.messages order by id desc limit 1) from public.inquiries','true note'],
    ['ann','cannot move a visit agreed by inquiry','select public.reschedule_booking($annspa, $wed, ''15:00'')','!no longer be changed'],
    ['ben','cannot move someone else''s','select public.reschedule_booking($annspa, $wed, ''16:00'')','!no longer be changed'],
    ['ann','cancels own','select public.set_booking_status($annspa, ''cancelled'')::text',''],
    ['ann','cannot reopen it','select public.set_booking_status($annspa, ''confirmed'')::text','!can''t be changed'],
    ['spa','can offer again after a cancellation','select public.accept_inquiry($inq, $wed, ''16:00'', 60, 5000)::text',''],
    ['ann','the cancelled visit is kept','select string_agg(status::text, '' '' order by status) from public.bookings where type = ''request''','pending cancelled'],
    ['postgres','even the server cannot double book','insert into public.bookings (salon_id, staff_id, salon_name, customer_name, service_name, staff_name, duration, price, fee, date, start_time, status, type) values ($sandali, $dilini, ''a'', ''a'', ''a'', ''a'', 30, 1, 50, $wed, ''10:15'', ''confirmed'', ''instant'')','!no_double_booking'],
    ['postgres','add a past visit','insert into public.bookings (id, customer_id, salon_id, staff_id, salon_name, customer_name, service_name, staff_name, duration, price, fee, date, start_time, status, type) values (''c0000000-0000-4000-8000-000000000001'', $ann, $sandali, $dilini, ''a'', ''a'', ''a'', ''a'', 30, 1, 50, $wed::date - 14, ''10:00'', ''confirmed'', ''instant'')',''],
    ['ann','cannot cancel a past visit','select public.set_booking_status(''c0000000-0000-4000-8000-000000000001'', ''cancelled'')::text','!can''t be changed'],
    ['owner','completes a past visit','select public.set_booking_status(''c0000000-0000-4000-8000-000000000001'', ''completed'')::text',''],
    ['owner','deletes a service','with x as (delete from public.services where id = $cut returning 1) select count(*) from x','1'],
    ['ben','booking survives the deletion','select count(*) from public.bookings where service_name like ''Signature%'' and service_id is null','2'],
    ['admin1','password alone is not enough','select count(*) from public.salon_private','0'],
    ['admin1','cannot publish without the code','select public.set_salon_status($draft, ''approved'')::text','!Only administrators'],
    ['admin','sees drafts','select count(*) from public.salons','9'],
    ['admin','sees private details','select count(*) from public.salon_private','9'],
    ['admin','cannot publish unverified','select public.set_salon_status($draft, ''approved'')::text','!verification checks'],
    ['admin','creates a salon','select (public.save_salon($json) is not null)::text','true'],
    ['admin','keeps the book-at-once choice','select instant::text from public.services where id = ''b0000000-0000-4000-8000-000000000001''','false'],
    ['anon','new draft is hidden','select count(*) from public.salons where slug = ''test-salon''','0'],
    ['admin','web address clash','select public.save_salon($json::jsonb || ''{"registrationNo":"PV-2"}'')::text','!web address'],
    ['admin','registration clash','select public.save_salon($json::jsonb || ''{"slug":"test-two","registrationNo":"pv-1"}'')::text','!registration number'],
    ['admin','cannot take over another salon''s service','select public.save_salon($json::jsonb || jsonb_build_object(''slug'', ''test-three'', ''registrationNo'', ''PV-3''))::text','!clashes with an existing'],
    ['admin','publishes','select public.set_salon_status($new, ''approved'')::text',''],
    ['anon','now live','select count(*) from public.salons where slug = ''test-salon''','1'],
    ['ann','not bookable at once','select status from public.book_appointment(''b0000000-0000-4000-8000-000000000001'', null, $wed, ''09:00'')','!no longer available'],
    ['postgres','salon allows it','with x as (update public.services set instant = true where id = ''b0000000-0000-4000-8000-000000000001'' returning 1) select count(*) from x','1'],
    ['ann','bookable','select concat_ws('' '', status, price) from public.book_appointment(''b0000000-0000-4000-8000-000000000001'', null, $wed, ''09:00'')','confirmed 1500'],
    ['admin','cannot unverify a live salon','select public.save_salon($json::jsonb || jsonb_build_object(''id'', $new, ''checks'', ''{}''::jsonb))::text','!verification checks'],
    ['admin','edit keeps the web address','select slug from public.salons where id = (select public.save_salon($json::jsonb || jsonb_build_object(''id'', $new, ''slug'', ''changed-it'')))','test-salon'],
    ['ann','booking still linked after an edit','select count(*) from public.bookings where service_id = ''b0000000-0000-4000-8000-000000000001'' and staff_id is not null','1'],
    ['admin','suspends','select public.set_salon_status($new, ''suspended'')::text',''],
    ['anon','hidden again','select count(*) from public.salons where slug = ''test-salon''','0'],
    ['admin','suspends a customer','select public.set_customer_status($ben, ''suspended'')::text',''],
    ['admin','everything was logged','select string_agg(action, '', '' order by id) from public.audit_log','salon created, salon published, salon edited, salon suspended, customer suspended'],
    ['admin','log cannot be edited','update public.audit_log set action = ''x''','!permission denied'],
    ['admin','log cannot be deleted','delete from public.audit_log','!permission denied'],
    ['ann','cannot read the log','select count(*) from public.audit_log','0'],
    ['admin','removes an owner''s access','select public.remove_owner_access($sandali)::text',''],
    ['owner','sees nothing afterwards','select count(*) from public.bookings','0'],
    ['admin1','cannot invite without the code','select public.create_invitation($sandali)','!Only administrators'],
    ['ann','cannot invite','select public.create_invitation($sandali)','!Only administrators'],
    ['anon','cannot invite','select public.create_invitation($sandali)','!permission denied'],
    ['admin','cannot invite to a draft','select public.create_invitation($draft)','!Publish the salon'],
    ['admin','old invitation','select public.create_invitation($sandali)','*'],
    ['admin','new invitation','select public.create_invitation($sandali)','*'],
    ['anon','replaced link stops working','select count(*) from public.invitation_details($oldtoken)','0'],
    ['anon','link shows the salon','select salon_name || '' '' || email from public.invitation_details($token)','Sandali Hair & Beauty sandali@salonconnect.demo'],
    ['anon','guessing shows nothing','select count(*) from public.invitation_details(''abc'')','0'],
    ['anon','cannot accept signed out','select public.accept_invitation($token)','!permission denied'],
    ['admin','link hash is unreadable','select token_hash from public.invitations','!permission denied'],
    ['ben','cannot see invitations','select count(*) from public.invitations','0'],
    ['ben','cannot use someone else''s link','select public.accept_invitation($token)','!different email'],
    ['postgres','owner signs up','with x as (update auth.users set email = ''Sandali@salonconnect.demo'' where id = $owner returning 1) select count(*) from x','1'],
    ['owner','unconfirmed email refused','select public.accept_invitation($token)','!different email'],
    ['anon','cannot save a service','select public.save_service($sandali, ''{"id":null,"name":"Zz","description":"","category":"hair","price":2000,"duration":30,"instant":null}'', ''{}'')::text','!permission denied'],
    ['ann','cannot save a service','select public.save_service($sandali, ''{"id":null,"name":"Zz","description":"","category":"hair","price":2000,"duration":30,"instant":null}'', ''{}'')::text','!You can''t edit'],
    ['spa','cannot save another salon''s service','select public.save_service($sandali, ''{"id":null,"name":"Zz","description":"","category":"hair","price":2000,"duration":30,"instant":null}'', ''{}'')::text','!You can''t edit'],
    ['spa','sets own walk-in time only','with x as (update public.salons set lead_slots = 3 returning 1) select count(*) from x','1'],
    ['spa','cannot read enquiries','select count(*) from public.enquiries','0'],
    ['postgres','owner confirms','with x as (update auth.users set email_confirmed_at = now() where id = $owner returning 1) select count(*) from x','1'],
    ['postgres','link expires','with x as (update public.invitations set expires_at = now() returning 1) select count(*) from x','1'],
    ['owner','expired link refused','select public.accept_invitation($token)','!expired'],
    ['postgres','link valid again','with x as (update public.invitations set expires_at = now() + interval ''1 day'' returning 1) select count(*) from x','1'],
    ['owner','accepts','select public.accept_invitation($token)','sandali'],
    ['owner','has the salon back','select (count(*) > 0)::text from public.bookings','true'],
    ['owner','link works once','select public.accept_invitation($token)','!already used'],
    ['anon','cannot delete accounts','select public.delete_my_account()::text','!permission denied'],
    ['stale','needs a recent password to delete','select public.delete_my_account()::text','!password again'],
    ['owner','owner cannot delete own login','select public.delete_my_account()::text','!Only customer accounts'],
    ['admin','admin cannot delete own login','select public.delete_my_account()::text','!Only customer accounts'],
    ['sus','suspended customer cannot delete','select public.delete_my_account()::text','!suspended'],
    ['ann','has upcoming visits','select (count(*) > 0)::text from public.bookings where status = ''confirmed'' and date > current_date','true'],
    ['ann','deletes own account','select public.delete_my_account()::text',''],
    ['ann','nothing left to see','select (select count(*) from public.profiles) + (select count(*) from public.bookings)','0'],
    ['postgres','login and profile are gone','select (select count(*) from auth.users where id = $ann) + (select count(*) from public.profiles where id = $ann)','0'],
    ['postgres','upcoming visits were cancelled','select count(*) from public.bookings where customer_name = ''Deleted customer'' and status in (''pending'', ''confirmed'') and date > current_date','0'],
    ['postgres','past visit kept without the name','select concat_ws('' '', status, customer_name) from public.bookings where id = ''c0000000-0000-4000-8000-000000000001''','completed Deleted customer'],
    ['postgres','phone number removed too','select count(*) from public.bookings where customer_name = ''Deleted customer'' and customer_phone <> ''''','0'],
    ['postgres','chats and unpaid offers are gone','select (select count(*) from public.inquiries where customer_name = ''ann'') + (select count(*) from public.messages m where not exists (select 1 from public.inquiries q where q.id = m.inquiry_id)) + (select count(*) from public.bookings where customer_name = ''Deleted customer'' and status = ''pending'')','0'],
    ['ben','other customers are untouched','select (count(*) > 0)::text from public.bookings where customer_name = ''ben''','true'],
    ['admin','a new salon keeps the id its photos use','select public.save_salon($json::jsonb || ''{"slug":"test-four","registrationNo":"PV-4","newId":"bbbbbbbb-0000-4000-8000-000000000001","services":[],"staff":[]}'')::text','bbbbbbbb-0000-4000-8000-000000000001'],
    ['anon','cannot add a photo','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000001.jpg'')','!row-level security'],
    ['ann','cannot add a photo','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000001.jpg'')','!row-level security'],
    ['admin1','cannot add a photo without the code','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000001.jpg'')','!row-level security'],
    ['owner','adds a photo to their salon','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000001.jpg'')',''],
    ['owner','adds its small copy','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000001-small.jpg'')',''],
    ['owner','cannot add to another salon','insert into storage.objects (bucket_id, name) values (''salon-photos'', $draft || ''/aaaaaaaa-0000-4000-8000-000000000001.jpg'')','!row-level security'],
    ['owner','cannot use another name','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/page.html'')','!row-level security'],
    ['owner','cannot use a deeper folder','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/x/aaaaaaaa-0000-4000-8000-000000000001.jpg'')','!row-level security'],
    ['owner','cannot use other storage','insert into storage.objects (bucket_id, name) values (''other'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000001.jpg'')','!row-level security'],
    ['admin','adds a photo to any salon','insert into storage.objects (bucket_id, name) values (''salon-photos'', $draft || ''/aaaaaaaa-0000-4000-8000-000000000002.jpg'')',''],
    ['owner','lists only their own photos','select count(*)::text from storage.objects','2'],
    ['ann','lists no photos','select count(*)::text from storage.objects','0'],
    ['admin','lists every photo','select count(*)::text from storage.objects','3'],
    ['postgres','fills the folder','insert into storage.objects (bucket_id, name) select ''salon-photos'', $sandali || ''/x'' || n from generate_series(1, 58) n',''],
    ['owner','cannot add more than 60 files','insert into storage.objects (bucket_id, name) values (''salon-photos'', $sandali || ''/aaaaaaaa-0000-4000-8000-000000000003.jpg'')','!row-level security']
  ];
  sql text; ok boolean; token text := ''; oldtoken text := '';
begin
  d := d + ((3 - extract(dow from d)::int + 6) % 7) + 1; -- next Wednesday
  for k, id in select * from jsonb_each_text(people) loop
    insert into auth.users (id, email, aud, role, raw_user_meta_data)
    values (id::uuid, k || '@example.com', 'authenticated', 'authenticated', jsonb_build_object('name', k, 'phone', 'junk'));
  end loop;
  update public.profiles set status = 'suspended' where name = 'sus';
  insert into public.admins values ((people->>'admin')::uuid);
  insert into public.salon_members select s.id, (people->>'owner')::uuid from public.salons s where slug = 'sandali';
  insert into public.salon_members select s.id, (people->>'spa')::uuid from public.salons s where slug = 'araliya';

  foreach c slice 1 in array tests loop
    n := n + 1; who := c[1]; sql := c[3];
    perform set_config('role', 'postgres', true);
    sql := replace(sql, '$oldtoken', quote_literal(oldtoken));
    sql := replace(sql, '$token', quote_literal(token));
    sql := replace(sql, '$owner', quote_literal(people->>'owner'));
    sql := replace(sql, '$json', quote_literal(draft));
    sql := replace(sql, '$wed', quote_literal(d));
    sql := replace(sql, '$annfirst', quote_literal(coalesce((select b.id::text from public.bookings b where customer_id = (people->>'ann')::uuid and start_time = '10:00' and price = 4500), '00000000-0000-4000-8000-000000000000')));
    sql := replace(sql, '$annspa', quote_literal(coalesce((select b.id::text from public.bookings b where customer_id = (people->>'ann')::uuid and salon_name like 'Araliya%' order by b.created_at desc, b.status limit 1), '00000000-0000-4000-8000-000000000000')));
    sql := replace(sql, '$ann', quote_literal(people->>'ann'));
    sql := replace(sql, '$ben', quote_literal(people->>'ben'));
    sql := replace(sql, '$sandali', quote_literal((select s.id from public.salons s where slug = 'sandali')));
    sql := replace(sql, '$draft', quote_literal((select s.id from public.salons s where slug = 'serendib-style')));
    sql := replace(sql, '$new', quote_literal(coalesce((select s.id::text from public.salons s where slug = 'test-salon'), '')));
    sql := replace(sql, '$cut', quote_literal(coalesce((select s.id::text from public.services s where name = 'Signature Cut & Blow-dry'), '')));
    sql := replace(sql, '$facial', quote_literal((select s.id from public.services s where name = 'Glow Facial')));
    sql := replace(sql, '$inq', quote_literal(coalesce((select q.id::text from public.inquiries q where customer_name = 'ann' limit 1), '00000000-0000-4000-8000-000000000000')));
    sql := replace(sql, '$therapist', quote_literal((select l.staff_id from public.staff_services l join public.services s on s.id = l.service_id join public.staff m on m.id = l.staff_id where s.name = 'Glow Facial' and extract(dow from d)::int = any (m.days) order by m.position limit 1)));
    sql := replace(sql, '$dilini', quote_literal((select s.id from public.staff s where name = 'Dilini Fernando')));
    sql := replace(sql, '$ishara', quote_literal((select s.id from public.staff s where name = 'Ishara Gunaratne')));
    perform set_config('request.jwt.claims', case when who in ('anon', 'postgres') then '{}' else
      json_build_object('sub', people->>(case who when 'admin1' then 'admin' when 'stale' then 'ann' else who end), 'role', 'authenticated',
        'email', who || '@example.com', 'aal', case who when 'admin' then 'aal2' else 'aal1' end,
        'amr', json_build_array(json_build_object('method', 'password', 'timestamp',
          extract(epoch from now())::bigint - case who when 'stale' then 3600 else 0 end)))::text end, true);
    begin
      perform set_config('role', case who when 'anon' then 'anon' when 'postgres' then 'postgres' else 'authenticated' end, true);
      v := null;
      if sql like 'insert %' then execute sql; else execute sql into v; end if;
      v := coalesce(v, '');
    exception when others then v := '!' || sqlerrm;
    end;
    if c[4] = '*' and v not like '!%' then oldtoken := token; token := v; end if;
    ok := case when c[4] = '*' then length(v) = 64 when c[4] like '!%' then v like '!%' || substr(c[4], 2) || '%' else v = c[4] end;
    if ok then passed := passed + 1; else fails := fails || format(E'\n- %s: %s | wanted %s | got %s', who, c[2], c[4], v); end if;
  end loop;
  perform set_config('role', 'postgres', true);
  raise exception 'RESULT: % of % passed%', passed, n, fails;
end $test$;

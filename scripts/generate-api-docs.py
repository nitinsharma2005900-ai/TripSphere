"""Keep the OpenAPI and runnable sandbox collection aligned with implemented routes."""
from pathlib import Path
import json

root=Path(__file__).resolve().parent.parent
schemas={
 'Register':{'email':{'type':'string','format':'email'},'password':{'type':'string','minLength':10,'maxLength':72},'fullName':{'type':'string','minLength':2}},
 'Login':{'email':{'type':'string','format':'email'},'password':{'type':'string'}},
 'Hold':{'roomTypeId':{'type':'string'},'checkInDate':{'type':'string','format':'date'},'checkOutDate':{'type':'string','format':'date'},'roomsCount':{'type':'integer','minimum':1,'maximum':20},'guestsCount':{'type':'integer','minimum':1,'maximum':50},'ratePlanId':{'type':'string'},'promoCode':{'type':'string'},'idempotencyKey':{'type':'string'}},
 'Confirm':{'holdId':{'type':'string'},'idempotencyKey':{'type':'string'},'guestDetails':{'type':'object','required':['fullName','email','phone'],'properties':{'fullName':{'type':'string'},'email':{'type':'string','format':'email'},'phone':{'type':'string'},'specialRequests':{'type':'string'}}},'paymentDetails':{'type':'object','required':['cardNumber','cardExpMonth','cardExpYear','cardCvc'],'properties':{key:{'type':'string'} for key in ['cardNumber','cardExpMonth','cardExpYear','cardCvc']}}},
 'Release':{'holdId':{'type':'string'}},'Cancel':{'reason':{'type':'string'}},'Wishlist':{'active':{'type':'boolean'}},
 'Promo':{'promoCode':{'type':'string'}},'Extend':{'holdId':{'type':'string'},'extensionMinutes':{'type':'integer','minimum':1,'maximum':30}},
 'Refund':{'reservationId':{'type':'string'},'refundAmount':{'type':'number','minimum':0.01},'reason':{'type':'string','minLength':3}},
 'Inventory':{'roomTypeId':{'type':'string'},'date':{'type':'string','format':'date'},'totalInventory':{'type':'integer','minimum':0},'basePrice':{'type':'number','minimum':0.01}},
 'Room':{'name':{'type':'string'},'code':{'type':'string'},'description':{'type':'string'},'maxGuests':{'type':'integer','minimum':1},'bedConfig':{'type':'string'},'roomSizeSqM':{'type':'integer','minimum':1},'totalRooms':{'type':'integer','minimum':1},'basePricePerNight':{'type':'number','minimum':0.01}},
 'Property':{'title':{'type':'string'},'description':{'type':'string'},'city':{'type':'string'},'country':{'type':'string'},'street':{'type':'string'},'latitude':{'type':'number'},'longitude':{'type':'number'}}
}
routes=[
 ('post','/auth/register','Register traveler','Register',False,201),('post','/auth/login','Sign in','Login',False,200),
 ('post','/auth/refresh','Rotate HttpOnly refresh session',None,False,200),('post','/auth/logout','Revoke session',None,True,200),('get','/auth/me','Current user',None,True,200),
 ('get','/properties','Search and rank properties',None,False,200),('post','/properties','Create managed property','Property',True,201),('get','/properties/{id}','Property details',None,False,200),
 ('get','/properties/{propertyId}/availability','Date availability',None,False,200),('post','/properties/{propertyId}/rooms','Create owned room type','Room',True,201),
 ('post','/inventory/quote','Authoritative FastAPI price quote','Hold',False,200),('post','/inventory/hold','Create inventory hold','Hold',True,201),('post','/inventory/release','Release owned hold','Release',True,200),
 ('post','/inventory/sweep','Administrator expiry sweep',None,True,200),('get','/inventory/holds/{holdId}','Owned hold and expiry',None,True,200),('patch','/inventory/holds/{holdId}','Update owned hold promotion','Promo',True,200),
 ('post','/reservations/confirm','Confirm sandbox payment and booking','Confirm',True,201),('get','/reservations','Role-scoped bookings',None,True,200),('get','/reservations/{id}','Owned booking',None,True,200),
 ('post','/reservations/{id}/cancel','Cancel booking and record sandbox refund','Cancel',True,200),('get','/reservations/voucher/{reference}','Owned voucher data',None,True,200),('get','/reservations/{id}/pdf','Download real PDF voucher',None,True,200),
 ('get','/me/itinerary','Traveler itinerary',None,True,200),('get','/me/wishlist','Persisted wishlist',None,True,200),('put','/me/wishlist/{propertyId}','Save/remove wishlist entry','Wishlist',True,200),
 ('get','/me/notifications','In-app notification center',None,True,200),('patch','/me/notifications/{id}','Mark owned notification read',None,True,200),
 ('get','/manager/properties','Owned property portfolio',None,True,200),('get','/manager/properties/{propertyId}/inventory','Owned inventory calendar',None,True,200),('patch','/manager/properties/{propertyId}/inventory','Update safe inventory capacity','Inventory',True,200),
 ('get','/support/reservations','Support booking search',None,True,200),('post','/support/extend-hold','Extend active hold only','Extend',True,200),('post','/support/force-refund','Bounded audited refund override','Refund',True,200),
 ('get','/admin/analytics','Actual platform metrics',None,True,200),('get','/admin/audit-logs','Audit events',None,True,200),('get','/admin/reconciliation','Sandbox payment reconciliation',None,True,200),
 ('get','/reports/bookings.csv','Role-scoped CSV report',None,True,200),('get','/destinations','Catalog-derived destination metrics',None,False,200),
]
paths={}
for method,path,title,body,auth,status in routes:
    op={'summary':title,'tags':[path.split('/')[1]],'security':[{'bearerAuth':[]}] if auth else [],'responses':{str(status):{'description':'Success'},'400':{'description':'Invalid request'},'401':{'description':'Authentication required'},'403':{'description':'Role or ownership denied'},'409':{'description':'Inventory/idempotency conflict'},'503':{'description':'Dependency unavailable; no invented success'}}}
    params=[]
    import re
    for name in re.findall(r'\{(\w+)\}',path): params.append({'name':name,'in':'path','required':True,'schema':{'type':'string'}})
    if path.endswith('/availability'): params += [{'name':n,'in':'query','required':True,'schema':{'type':'string','format':'date'}} for n in ['checkInDate','checkOutDate']]
    if path=='/properties': params += [{'name':n,'in':'query','schema':{'type':'string'}} for n in ['destination','category','minPrice','maxPrice','minRating','sort','checkInDate','checkOutDate','guestsCount','page','limit']]
    if params: op['parameters']=params
    if body: op['requestBody']={'required':True,'content':{'application/json':{'schema':{'$ref':f'#/components/schemas/{body}'}}}}
    if path.endswith('/pdf'): op['responses']['200']['content']={'application/pdf':{'schema':{'type':'string','format':'binary'}}}
    if path.endswith('.csv'): op['responses']['200']['content']={'text/csv':{'schema':{'type':'string'}}}
    paths.setdefault('/api/v1'+path,{})[method]=op
for p in ['/health','/ready']: paths[p]={'get':{'summary':p[1:],'responses':{'200':{'description':'Health/dependency status'}}}}
paths['/api/v1/payments/webhook']={'post':{'summary':'HMAC-SHA256 sandbox callback reconciliation','description':'Raw JSON must match a settled sandbox transaction. Header is hex HMAC-SHA256 over exact body bytes using private SANDBOX_WEBHOOK_SECRET. Event IDs are idempotent. No real provider is configured.','parameters':[{'name':'x-sandbox-signature','in':'header','required':True,'schema':{'type':'string'}}],'responses':{'200':{'description':'Reconciled'},'401':{'description':'Invalid signature'},'409':{'description':'Mismatched settlement'}}}}
spec={'openapi':'3.0.3','info':{'title':'TripSphere Core API','version':'1.1.0','description':'Persistent booking API. PostgreSQL is authoritative. Hotel inventory and payments are synthetic/sandbox; email delivery is in-app only.'},'servers':[{'url':'https://tripsphere-core-i2vc.onrender.com'},{'url':'http://localhost:4000'}],'paths':paths,'components':{'securitySchemes':{'bearerAuth':{'type':'http','scheme':'bearer','bearerFormat':'JWT'}},'schemas':{name:{'type':'object','properties':fields,'required':{'Register':['email','password','fullName'],'Login':['email','password'],'Hold':['roomTypeId','checkInDate','checkOutDate'],'Confirm':['holdId','guestDetails','paymentDetails']}.get(name,list(fields))} for name,fields in schemas.items()}}}
(root/'docs/openapi/openapi-core.json').write_text(json.dumps(spec,indent=2)+'\n')
items=[]
def item(name,method,path,body=None,public=False,capture=None):
    req={'method':method,'header':[],'url':'{{baseUrl}}'+path,'auth':{'type':'noauth'} if public else {'type':'bearer','bearer':[{'key':'token','value':'{{token}}','type':'string'}]}}
    if body is not None: req.update(header=[{'key':'Content-Type','value':'application/json'}],body={'mode':'raw','raw':json.dumps(body,indent=2),'options':{'raw':{'language':'json'}}})
    event=[]
    script="pm.test('Successful response', () => pm.expect(pm.response.code).to.be.oneOf([200,201]));"
    if capture: script += '\n'+capture
    event.append({'listen':'test','script':{'type':'text/javascript','exec':script.splitlines()}})
    items.append({'name':name,'request':req,'event':event})
item('Register isolated traveler','POST','/api/v1/auth/register',{'email':'sandbox-{{runId}}@example.test','password':'{{password}}','fullName':'Postman Traveler'},True,"pm.collectionVariables.set('token',pm.response.json().data.token);")
item('Search properties','GET','/api/v1/properties?destination=Kyoto&sort=price_asc',public=True)
selection={'roomTypeId':'room-kyoto-pavilion','checkInDate':'{{checkInDate}}','checkOutDate':'{{checkOutDate}}','roomsCount':1,'guestsCount':2,'ratePlanId':'rp-kyoto-flex','promoCode':'LUXURY15'}
item('Server quote','POST','/api/v1/inventory/quote',selection,True)
item('Create hold','POST','/api/v1/inventory/hold',selection,capture="pm.collectionVariables.set('holdId',pm.response.json().data.holdId);")
item('Inspect hold','GET','/api/v1/inventory/holds/{{holdId}}')
item('Sandbox payment and confirmation','POST','/api/v1/reservations/confirm',{'holdId':'{{holdId}}','guestDetails':{'fullName':'Postman Traveler','email':'sandbox-{{runId}}@example.test','phone':'+15550102030'},'paymentDetails':{'cardNumber':'4242424242424242','cardExpMonth':'12','cardExpYear':'2035','cardCvc':'123'}},capture="const b=pm.response.json().data;pm.collectionVariables.set('bookingId',b.id);pm.collectionVariables.set('reference',b.booking_reference);")
item('Owned voucher','GET','/api/v1/reservations/voucher/{{reference}}')
item('PDF download','GET','/api/v1/reservations/{{bookingId}}/pdf')
item('Itinerary','GET','/api/v1/me/itinerary')
item('Notifications','GET','/api/v1/me/notifications')
item('Save wishlist','PUT','/api/v1/me/wishlist/prop-kyoto-zenith',{'active':True})
item('Cancellation and sandbox refund','POST','/api/v1/reservations/{{bookingId}}/cancel',{'reason':'Postman sandbox verification'})
item('Logout and revoke','POST','/api/v1/auth/logout')
pre="""if(!pm.collectionVariables.get('runId'))pm.collectionVariables.set('runId',pm.variables.replaceIn('{{$guid}}'));
if(!pm.collectionVariables.get('password'))pm.collectionVariables.set('password',pm.variables.replaceIn('Private-{{$guid}}!'));
if(!pm.collectionVariables.get('checkInDate')){
pm.collectionVariables.set('checkInDate',new Date(Date.now()+30*86400000).toISOString().slice(0,10));
pm.collectionVariables.set('checkOutDate',new Date(Date.now()+33*86400000).toISOString().slice(0,10));
}"""
collection={'info':{'name':'TripSphere verified sandbox lifecycle','schema':'https://schema.getpostman.com/json/collection/v2.1.0/collection.json','description':'Run in order. Generates a private random traveler fixture. No staff credentials are included. No real payment is made.'},'variable':[{'key':k,'value':v} for k,v in {'baseUrl':'http://localhost:4000','token':'','password':'','runId':'','holdId':'','bookingId':'','reference':''}.items()],'event':[{'listen':'prerequest','script':{'type':'text/javascript','exec':pre.splitlines()}}],'item':items}
(root/'postman/tripsphere.postman_collection.json').write_text(json.dumps(collection,indent=2)+'\n')
print(f'Generated {len(paths)} OpenAPI paths and {len(items)} runnable Postman requests.')

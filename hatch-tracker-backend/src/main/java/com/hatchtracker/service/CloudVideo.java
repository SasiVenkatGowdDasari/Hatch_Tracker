package com.hatchtracker.service;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.transaction.support.*;
import org.slf4j.LoggerFactory;
@Component
public class CloudVideo {
 @Value("${CLOUDINARY_CLOUD_NAME:}") String cloud;
 @Value("${CLOUDINARY_API_KEY:}") String key;
 @Value("${CLOUDINARY_API_SECRET:}") String secret;
 private final RestClient client=RestClient.builder().requestFactory(requestFactory()).build();
 private static org.springframework.http.client.SimpleClientHttpRequestFactory requestFactory(){
  var factory=new org.springframework.http.client.SimpleClientHttpRequestFactory();
  factory.setConnectTimeout(10000); factory.setReadTimeout(30000); return factory;
 }
 private void ready(){if(!cloud.matches("[a-zA-Z0-9_-]+")||key.isBlank()||secret.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Cloudinary credentials missing.");}
 private Map<String,String> signed(Map<String,String> values){
  ready(); var p=new TreeMap<>(values); p.put("timestamp",Long.toString(System.currentTimeMillis()/1000));
  String raw=String.join("&",p.entrySet().stream().map(e->e.getKey()+"="+e.getValue()).toList())+secret;
  try {p.put("signature",HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8))));}catch(Exception e){throw new IllegalStateException("Signing failed");}
  p.put("api_key",key); return p;
 }
 private String endpoint(String action){return "https://api.cloudinary.com/v1_1/"+cloud+"/video/"+action;}
 public Map<String,Object> authorize(String id){
  var params=signed(Map.of("public_id",id,"type","authenticated","asset_folder","Hatch_Tracker/feedback_videos","overwrite","false","allowed_formats","mp4,mov,webm"));
  return Map.of("url",endpoint("upload"),"params",params);
 }
 public Map<?,?> resource(String id){
  ready();
  try{return client.get().uri("https://api.cloudinary.com/v1_1/"+cloud+"/resources/video/authenticated/"+id+"?image_metadata=true").headers(h->h.setBasicAuth(key,secret)).retrieve().body(Map.class);}
  catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Unable to verify uploaded video with Cloudinary.");}
 }
 public String playback(String id,String format){
  var p=signed(Map.of("public_id",id,"format",format,"type","authenticated","expires_at",Long.toString(System.currentTimeMillis()/1000+3600),"attachment","false"));
  var u=UriComponentsBuilder.fromUriString(endpoint("download")); p.forEach((k,v)->u.queryParam(k,v)); return u.build().encode().toUriString();
 }
 public void uploadPhoto(String id, byte[] jpeg){
  ready(); var data=new LinkedMultiValueMap<String,String>();
  signed(Map.of("public_id",id,"type","authenticated","asset_folder","Hatch_Tracker/delivery_images","overwrite","false")).forEach(data::add);
  data.add("file","data:image/jpeg;base64,"+Base64.getEncoder().encodeToString(jpeg));
  try {var result=client.post().uri("https://api.cloudinary.com/v1_1/"+cloud+"/image/upload").contentType(MediaType.APPLICATION_FORM_URLENCODED).body(data).retrieve().body(Map.class);
   if(result==null||!id.equals(result.get("public_id")))throw new IllegalStateException();
  }catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Photo upload failed.");}
 }
 public String photoUrl(String id){var p=signed(Map.of("public_id",id,"format","jpg","type","authenticated","expires_at",Long.toString(System.currentTimeMillis()/1000+600),"attachment","false"));var u=UriComponentsBuilder.fromUriString("https://api.cloudinary.com/v1_1/"+cloud+"/image/download");p.forEach((k,v)->u.queryParam(k,v));return u.build().encode().toUriString();}
 public void cleanupPhoto(String id,boolean onCommit){if(id==null)return;TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){@Override public void afterCompletion(int status){if((status==STATUS_COMMITTED)==onCommit){try{var data=new LinkedMultiValueMap<String,String>();signed(Map.of("public_id",id,"type","authenticated","invalidate","true")).forEach(data::add);client.post().uri("https://api.cloudinary.com/v1_1/"+cloud+"/image/destroy").contentType(MediaType.APPLICATION_FORM_URLENCODED).body(data).retrieve().body(Map.class);}catch(Exception e){LoggerFactory.getLogger(CloudVideo.class).warn("Photo cleanup failed for {}",id);}}}});}
 public void destroy(String id){var data=new LinkedMultiValueMap<String,String>(); signed(Map.of("public_id",id,"type","authenticated","invalidate","true")).forEach(data::add); var result=client.post().uri(endpoint("destroy")).contentType(MediaType.APPLICATION_FORM_URLENCODED).body(data).retrieve().body(Map.class); if(result==null||!Set.of("ok","not found").contains(result.get("result")))throw new IllegalStateException("Cloudinary deletion failed");}
 public void cleanup(String id,boolean onCommit){TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){@Override public void afterCompletion(int status){if((status==STATUS_COMMITTED)==onCommit){try{destroy(id);}catch(Exception e){LoggerFactory.getLogger(CloudVideo.class).warn("Cloudinary cleanup failed for asset {}. Manual cleanup required.",id);}}}});}
}

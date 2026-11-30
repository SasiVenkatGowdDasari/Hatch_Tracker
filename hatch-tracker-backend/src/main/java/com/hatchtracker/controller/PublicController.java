package com.hatchtracker.controller;

import com.hatchtracker.repository.*;
import com.hatchtracker.service.CloudVideo;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/public")
@Transactional(readOnly = true)
public class PublicController {
    private final HatchingRecordRepository hatches;
    private final CandlingRecordRepository candles;
    private final FeedbackVideoRepository videos;
    private final CloudVideo cloud;
    private final DeliveryRecordRepository deliveries;
    public PublicController(HatchingRecordRepository hatches, CandlingRecordRepository candles, FeedbackVideoRepository videos, CloudVideo cloud, DeliveryRecordRepository deliveries) {
        this.hatches=hatches; this.candles=candles; this.videos=videos; this.cloud=cloud; this.deliveries=deliveries;
    }
    public record Result(Long id, String customerName, String village, BigDecimal hatchRate, boolean hasVideo, String photoUrl) {}
    public record History(List<Result> results) {}
    public record Playback(String url) {}
    @GetMapping("/history")
    public ResponseEntity<History> history() {
        var videoIds=videos.findPublicEligibleVideos().stream().map(v->v.getBatch().getId()).collect(java.util.stream.Collectors.toSet());
        var rows=hatches.findPublicSuccessfulHatches().stream().map(h->{
            var batch=h.getBatch(); var c=candles.findByBatch_Id(batch.getId()).orElseThrow();
            int veined=c.getVeinedEggs(), hatched=h.getHatchedChicks();
            var rate=BigDecimal.valueOf(hatched).multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(veined),2,RoundingMode.HALF_UP);
            return new Result(batch.getId(),h.isPublicIdentityConsent()?batch.getCustomer().getName():null,h.isPublicIdentityConsent()?batch.getCustomer().getVillage():null,rate,videoIds.contains(batch.getId()),deliveries.findByBatch_Id(batch.getId()).filter(d->d.isPhotoApproved() && d.getDeliveryStatus()==com.hatchtracker.enums.DeliveryStatus.DELIVERED && d.getPhotoPublicId()!=null).map(d->cloud.photoUrl(d.getPhotoPublicId())).orElse(null));
        }).toList();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new History(rows));
    }
    @GetMapping("/history/{id}/video")
    public ResponseEntity<Playback> video(@PathVariable Long id) {
        var v=videos.findPublicVideoByBatchId(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Public video unavailable."));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Playback(cloud.playback(v.getPublicId(),v.getVideoFormat())));
    }
}

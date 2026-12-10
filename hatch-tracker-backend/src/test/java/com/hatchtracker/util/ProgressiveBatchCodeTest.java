package com.hatchtracker.util;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
class ProgressiveBatchCodeTest {
 private final LocalDate date=LocalDate.of(2026,12,10);
 @Test void progressive(){var taken=new HashSet<String>();for(var p:List.of("VS","VSA","VES","VSAI","VESA","VENS","VESAI")){var code=ProgressiveBatchCode.allocate("Sai","Venkat",date,taken::contains);assertEquals(p+" - 10/12/26",code);taken.add(code);}}
 @Test void sameNamesAndShortNames(){assertEquals("VS - 10/12/26-02",ProgressiveBatchCode.allocate("S","V",date,Set.of("VS - 10/12/26")::contains));}
 @Test void differentDate(){assertEquals("VS - 10/12/26",ProgressiveBatchCode.allocate("Sai","Venkat",date,Set.of("VS - 09/12/26")::contains));}
 @Test void invalidNames(){assertThrows(IllegalArgumentException.class,()->ProgressiveBatchCode.allocate("!","V",date,x->false));}
}

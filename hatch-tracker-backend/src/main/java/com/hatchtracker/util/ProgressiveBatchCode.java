package com.hatchtracker.util;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Predicate;

/** Shortest available prefix; first-name letters always precede last-name letters. */
public final class ProgressiveBatchCode {
    private ProgressiveBatchCode() {}
    public static String allocate(String first,String last,LocalDate date,Predicate<String> exists){
        int[] f=letters(first),l=letters(last);
        if(f.length==0||l.length==0)throw new IllegalArgumentException("First and last names must contain letters.");
        String tail="-"+date.format(DateTimeFormatter.ofPattern("dd-MM-yy",Locale.ROOT));
        Set<String> tried=new HashSet<>(); String shortest=new String(f,0,1)+new String(l,0,1);
        // Grow the first-name prefix first, then the last-name prefix, checking the full dated code.
        for(int size=2;size<=Math.min(f.length+l.length,110);size++){
            for(int a=1;a<=f.length && a<size;a++){
                int b=size-a;if(b>l.length)continue;
                String prefix=new String(f,0,a)+new String(l,0,b);
                if(prefix.length()+tail.length()>128)continue;
                String code=prefix+tail;
                if(tried.add(code)&&!exists.test(code))return code;
            }
        }
        for(int i=2;i<=9999;i++){
            String code=shortest+tail+String.format(Locale.ROOT,"-%02d",i);
            if(!exists.test(code))return code;
        }
        throw new IllegalArgumentException("No batch code available. Contact the owner.");
    }
    /** Preserve the physical label prefix whenever available on the corrected start date. */
    public static String redate(String current,String first,String last,LocalDate date,Predicate<String> exists){
        Objects.requireNonNull(date,"Incubation start date is required");
        var match=java.util.regex.Pattern.compile("^(.+?)-\\d{2}-\\d{2}-\\d{2}(-\\d+)?$").matcher(current);
        if(match.matches()){
            String candidate=match.group(1)+"-"+date.format(DateTimeFormatter.ofPattern("dd-MM-yy",Locale.ROOT))+(match.group(2)==null?"":match.group(2));
            if(candidate.length()<=128 && (candidate.equals(current)||!exists.test(candidate)))return candidate;
        }
        return allocate(first,last,date,exists);
    }
    private static int[] letters(String s){return (s==null?"":s).toUpperCase(Locale.ROOT).codePoints().filter(Character::isLetter).toArray();}
}

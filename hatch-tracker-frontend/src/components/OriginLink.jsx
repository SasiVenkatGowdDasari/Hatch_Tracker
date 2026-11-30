import {Link,useLocation} from "react-router-dom";
export default function OriginLink({state,...props}) {
 const location=useLocation();
 return <Link {...props} state={{...state,origin:location.pathname+location.search,originKey:location.key}}/>;
}

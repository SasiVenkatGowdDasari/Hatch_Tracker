import { Component } from "react";
export default class PageBoundary extends Component {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<section role="alert" className="rounded-xl border border-slate-200 bg-white p-6 space-y-3"><h2 className="font-semibold">Unable to display this page</h2><p className="text-sm text-slate-600">Try opening the page again.</p><button className="rounded-xl bg-brand-700 text-white px-4 py-3" onClick={()=>this.setState({failed:false})}>Try again</button></section>:this.props.children;}
}
